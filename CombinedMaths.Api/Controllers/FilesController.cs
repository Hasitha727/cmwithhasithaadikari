using System.Net;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;
using CombinedMaths.Api.Data;
using CombinedMaths.Api.DTOs;
using CombinedMaths.Api.Models;
using CombinedMaths.Api.Services;

namespace CombinedMaths.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FilesController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly TokenService _tokens;

    public FilesController(AppDbContext context, TokenService tokens)
    {
        _context = context;
        _tokens = tokens;
    }

    // Teacher-only: Database file storage usage summary (without loading file bytes into memory)
    [HttpGet("storage-summary")]
    public async Task<IActionResult> GetStorageSummary()
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }
        if (!string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Teacher access required." });
        }

        var stats = await _context.StoredFiles
            .GroupBy(f => f.Folder)
            .Select(g => new
            {
                Folder = g.Key,
                Count = g.Count(),
                Bytes = g.Sum(x => x.SizeBytes)
            })
            .ToListAsync();

        long papersBytes = 0;
        int papersCount = 0;
        long submissionsBytes = 0;
        int submissionsCount = 0;
        long otherBytes = 0;
        int otherCount = 0;

        foreach (var s in stats)
        {
            if (string.Equals(s.Folder, "papers", StringComparison.OrdinalIgnoreCase))
            {
                papersBytes += s.Bytes;
                papersCount += s.Count;
            }
            else if (string.Equals(s.Folder, "submissions", StringComparison.OrdinalIgnoreCase))
            {
                submissionsBytes += s.Bytes;
                submissionsCount += s.Count;
            }
            else
            {
                otherBytes += s.Bytes;
                otherCount += s.Count;
            }
        }

        var totalBytes = papersBytes + submissionsBytes + otherBytes;
        var totalFiles = papersCount + submissionsCount + otherCount;

        var envLimit = Environment.GetEnvironmentVariable("STORAGE_LIMIT_MB")?.Trim();
        var limitMb = double.TryParse(envLimit, out var parsedLimit) && parsedLimit > 0 ? parsedLimit : 500.0;

        var usedMb = Math.Round((double)totalBytes / (1024 * 1024), 2);
        var papersMb = Math.Round((double)papersBytes / (1024 * 1024), 2);
        var submissionsMb = Math.Round((double)submissionsBytes / (1024 * 1024), 2);
        var usedPercent = limitMb > 0 ? Math.Min(100, Math.Round((usedMb / limitMb) * 100, 1)) : 0;

        return Ok(new
        {
            totalBytes,
            totalFiles,
            usedMb,
            limitMb,
            usedPercent,
            papersCount,
            papersMb,
            submissionsCount,
            submissionsMb
        });
    }

    [HttpPost("upload")]
    [RequestSizeLimit(35 * 1024 * 1024)] // 35 MB max
    public async Task<ActionResult<UploadResultDto>> UploadFile([FromForm] IFormFile file, [FromQuery] string folder = "general")
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        if (string.Equals(folder, "papers", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Teacher access required." });
        }

        if (file == null || file.Length == 0)
        {
            return BadRequest(new { message = "No file was uploaded." });
        }

        // Allowed extensions (submissions also support Word documents .doc/.docx)
        var isPaperUpload = string.Equals(folder, "papers", StringComparison.OrdinalIgnoreCase);
        var allowedExts = isPaperUpload
            ? new[] { ".pdf" }
            : new[] { ".pdf", ".doc", ".docx", ".png", ".jpg", ".jpeg", ".webp" };
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();

        if (!allowedExts.Contains(ext))
        {
            return BadRequest(new
            {
                message = isPaperUpload
                    ? "Only PDF files are supported for question papers."
                    : "Only PDF, DOC, DOCX, PNG, JPG, and WEBP files are supported."
            });
        }

        var contentType = ext switch
        {
            ".pdf" => "application/pdf",
            ".doc" => "application/msword",
            ".docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".webp" => "image/webp",
            _ => "application/octet-stream"
        };

        using var memoryStream = new MemoryStream();
        await file.CopyToAsync(memoryStream);
        var bytes = memoryStream.ToArray();

        var fileId = $"file-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}-{Guid.NewGuid().ToString("N")[..8]}";
        var storedFile = new StoredFile
        {
            Id = fileId,
            FileName = file.FileName,
            ContentType = contentType,
            Folder = string.IsNullOrWhiteSpace(folder) ? "general" : folder,
            Data = bytes,
            SizeBytes = bytes.LongLength,
            CreatedAt = DateTime.UtcNow
        };

        _context.StoredFiles.Add(storedFile);
        await _context.SaveChangesAsync();

        var fileSizeMb = $"{Math.Round((double)bytes.LongLength / (1024 * 1024), 2)} MB";
        var fileUrl = $"/api/files/{storedFile.Id}";

        return Ok(new UploadResultDto(
            FileName: storedFile.FileName,
            FileUrl: fileUrl,
            FileSizeMb: fileSizeMb
        ));
    }

    // Multi-photo submission gallery viewer (renders ordered answer sheet photos with print/download)
    [HttpGet("gallery")]
    public async Task<IActionResult> GetImageGallery([FromQuery] string ids)
    {
        if (string.IsNullOrWhiteSpace(ids))
        {
            return BadRequest(new { message = "No file IDs specified." });
        }

        var orderedIds = ids.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct()
            .Take(40)
            .ToList();

        if (orderedIds.Count == 0)
        {
            return BadRequest(new { message = "No valid file IDs specified." });
        }

        var files = await _context.StoredFiles
            .Where(f => orderedIds.Contains(f.Id))
            .Select(f => new { f.Id, f.FileName, f.ContentType, f.SizeBytes })
            .ToListAsync();

        var fileMap = files.ToDictionary(f => f.Id, StringComparer.Ordinal);
        var orderedFiles = orderedIds.Where(fileMap.ContainsKey).Select(id => fileMap[id]).ToList();

        if (orderedFiles.Count == 0)
        {
            return NotFound(new { message = "No files found." });
        }

        var sb = new StringBuilder();
        sb.Append("""
            <!doctype html>
            <html lang="en">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1" />
              <title>CM with Hasitha Adikari — Answer Script Pages</title>
              <style>
                body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
                .wrap { max-width: 920px; margin: 0 auto; }
                .bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 14px 20px; margin-bottom: 20px; box-shadow: 0 4px 16px rgba(0,0,0,0.04); }
                .bar h1 { font-size: 16px; margin: 0; }
                .btn { background: #4f46e5; color: #fff; border: none; border-radius: 999px; padding: 8px 16px; font-size: 12px; font-weight: 700; cursor: pointer; text-decoration: none; }
                .page { background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 16px; margin-bottom: 20px; box-shadow: 0 4px 16px rgba(0,0,0,0.03); page-break-inside: avoid; }
                .meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 12px; color: #475569; }
                .meta strong { color: #0f172a; }
                .page img { width: 100%; height: auto; border-radius: 12px; display: block; border: 1px solid #f1f5f9; }
                @media print { .bar { display: none; } body { background: #fff; padding: 0; } .page { border: none; box-shadow: none; padding: 0; margin-bottom: 12px; } }
              </style>
            </head>
            <body>
              <div class="wrap">
                <div class="bar">
                  <div>
                    <div style="font-size:11px;font-weight:800;color:#4f46e5;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:2px;">CM with Hasitha Adikari</div>
                    <h1>Submitted Answer Script (
            """);
        sb.Append(orderedFiles.Count);
        sb.Append("""
             Pages)</h1>
                  </div>
                  <button class="btn" onclick="window.print()">Print / Save as PDF</button>
                </div>
            """);

        for (var i = 0; i < orderedFiles.Count; i++)
        {
            var f = orderedFiles[i];
            var encodedId = Uri.EscapeDataString(f.Id);
            var encodedName = WebUtility.HtmlEncode(f.FileName);
            var sizeMb = Math.Round((double)f.SizeBytes / (1024 * 1024), 2);
            sb.Append($"""
                <div class="page">
                  <div class="meta">
                    <span><strong>Page {i + 1}</strong> &bull; {encodedName} ({sizeMb} MB)</span>
                    <a class="btn" href="/api/files/{encodedId}?download=true">Download</a>
                  </div>
                  <img src="/api/files/{encodedId}" alt="Page {i + 1}" />
                </div>
            """);
        }

        sb.Append("""
              </div>
            </body>
            </html>
            """);

        return Content(sb.ToString(), "text/html; charset=utf-8");
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetFile(string id, [FromQuery] bool download = false)
    {
        var storedFile = await _context.StoredFiles.FindAsync(id);
        if (storedFile == null)
        {
            return NotFound(new { message = "File not found." });
        }

        var contentDisposition = new ContentDispositionHeaderValue(download ? "attachment" : "inline");
        contentDisposition.SetHttpFileName(storedFile.FileName);
        Response.Headers["Content-Disposition"] = contentDisposition.ToString();

        return File(storedFile.Data, storedFile.ContentType, enableRangeProcessing: true);
    }
}
