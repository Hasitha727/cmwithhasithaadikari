using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using CombinedMaths.Api.Data;
using CombinedMaths.Api.DTOs;
using CombinedMaths.Api.Models;
using CombinedMaths.Api.Services;

namespace CombinedMaths.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PapersController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly TokenService _tokens;

    public PapersController(AppDbContext context, TokenService tokens)
    {
        _context = context;
        _tokens = tokens;
    }

    private static readonly string[] CanonicalSections =
    [
        "Home Work Assignment",
        "Challenge Papers",
        "Week Test",
        "Month Test",
        "Full Papers",
        "Tutes"
    ];

    private static string NormalizeSection(string? section)
    {
        if (string.IsNullOrWhiteSpace(section))
        {
            return "Full Papers";
        }

        var trimmed = section.Trim();
        var match = CanonicalSections.FirstOrDefault(s => s.Equals(trimmed, StringComparison.OrdinalIgnoreCase));
        return match ?? trimmed;
    }

    private static string NormalizePaperMode(string? mode)
    {
        return string.Equals(mode?.Trim(), "SUBMISSION_LINK", StringComparison.OrdinalIgnoreCase)
            ? "SUBMISSION_LINK"
            : "TIMED_EXAM";
    }

    private static DateTime? ParseUtcDateTime(string? isoString)
    {
        if (string.IsNullOrWhiteSpace(isoString))
        {
            return null;
        }
        if (DateTimeOffset.TryParse(isoString.Trim(), out var dto))
        {
            return DateTime.SpecifyKind(dto.UtcDateTime, DateTimeKind.Utc);
        }
        return null;
    }

    private static string NormalizeVisibility(string? visibility)
    {
        return string.Equals(visibility?.Trim(), "SELECTED", StringComparison.OrdinalIgnoreCase)
            ? "SELECTED"
            : "ALL";
    }

    private static List<string> NormalizeStudentIds(List<string>? studentIds)
    {
        if (studentIds == null || studentIds.Count == 0)
        {
            return new List<string>();
        }

        return studentIds
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Select(id => id.Trim())
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Paper>>> GetPapers()
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var papers = await _context.Papers.ToListAsync();
        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        if (!isTeacher)
        {
            papers = papers.Where(p => p.CanStudentAccess(auth.UserId)).ToList();
        }

        return Ok(papers);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Paper>> GetPaper(string id)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var paper = await _context.Papers.FindAsync(id);
        if (paper == null)
        {
            return NotFound();
        }

        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        if (!isTeacher && !paper.CanStudentAccess(auth.UserId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "You do not have access to this paper." });
        }

        return Ok(paper);
    }

    [HttpPost]
    public async Task<ActionResult<Paper>> CreatePaper([FromBody] CreatePaperRequest request)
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

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest(new { message = "Paper title is required." });
        }

        var paperMode = NormalizePaperMode(request.PaperMode);
        var isSubmissionLink = paperMode == "SUBMISSION_LINK";

        if (!isSubmissionLink && string.IsNullOrWhiteSpace(request.PdfUrl))
        {
            return BadRequest(new { message = "Please upload a Question Paper PDF." });
        }

        var visibility = NormalizeVisibility(request.Visibility);
        var assignedStudentIds = visibility == "SELECTED"
            ? NormalizeStudentIds(request.AssignedStudentIds)
            : new List<string>();

        if (visibility == "SELECTED" && assignedStudentIds.Count == 0)
        {
            return BadRequest(new { message = "Please select at least one student for this paper." });
        }

        var count = await _context.Papers.CountAsync();
        var slTime = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(5.5));
        var parsedDueDateUtc = ParseUtcDateTime(request.DueDateUtc);
        if (isSubmissionLink && !parsedDueDateUtc.HasValue)
        {
            parsedDueDateUtc = DateTime.SpecifyKind(DateTime.UtcNow.AddDays(7), DateTimeKind.Utc);
        }

        var defaultSection = isSubmissionLink ? "Home Work Assignment" : "Full Papers";
        var section = string.IsNullOrWhiteSpace(request.Section)
            ? defaultSection
            : NormalizeSection(request.Section);

        var paper = new Paper
        {
            Id = $"paper-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Code = isSubmissionLink ? $"CM-26-HW{count + 1}" : $"CM-26-P{count + 1}",
            Title = request.Title.Trim(),
            Subject = string.IsNullOrWhiteSpace(request.Subject) ? "Combined Mathematics (Full)" : request.Subject,
            Section = section,
            CourseName = "Combined Mathematics 2026 (A/L)",
            PaperMode = paperMode,
            DurationMinutes = isSubmissionLink ? 0 : request.DurationMinutes,
            GracePeriodMinutes = isSubmissionLink ? 0 : (request.GracePeriodMinutes > 0 ? request.GracePeriodMinutes : 15),
            OpenedDate = slTime.ToString("dddd, d MMMM yyyy, h:mm tt"),
            DueDate = !string.IsNullOrWhiteSpace(request.DueDate) ? request.DueDate.Trim() : slTime.AddDays(7).ToString("dddd, d MMMM yyyy, 11:59 'PM'"),
            DueDateUtc = parsedDueDateUtc,
            PdfUrl = isSubmissionLink ? string.Empty : request.PdfUrl!.Trim(),
            PdfFileName = isSubmissionLink ? string.Empty : (!string.IsNullOrWhiteSpace(request.PdfFileName) ? request.PdfFileName.Trim() : "Question_Paper.pdf"),
            PdfFileSize = isSubmissionLink ? string.Empty : "PDF",
            Instructions = !string.IsNullOrWhiteSpace(request.Instructions)
                ? request.Instructions.Trim()
                : (isSubmissionLink
                    ? "Complete the assigned work and upload your answers as a PDF, document, or clear page photos before the deadline."
                    : "Answer all questions clearly. Show all working steps."),
            TotalMarks = request.TotalMarks ?? 100,
            Visibility = visibility,
            AssignedStudentIds = assignedStudentIds
        };

        _context.Papers.Add(paper);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetPaper), new { id = paper.Id }, paper);
    }

    [HttpPut("{id}/visibility")]
    public async Task<ActionResult<Paper>> UpdatePaperVisibility(string id, [FromBody] UpdatePaperVisibilityRequest request)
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

        var paper = await _context.Papers.FindAsync(id);
        if (paper == null)
        {
            return NotFound(new { message = "Paper not found." });
        }

        var visibility = NormalizeVisibility(request.Visibility);
        var assignedStudentIds = visibility == "SELECTED"
            ? NormalizeStudentIds(request.AssignedStudentIds)
            : new List<string>();

        if (visibility == "SELECTED" && assignedStudentIds.Count == 0)
        {
            return BadRequest(new { message = "Please select at least one student for this paper." });
        }

        paper.Visibility = visibility;
        paper.AssignedStudentIds = assignedStudentIds;

        if (!string.IsNullOrWhiteSpace(request.DueDate))
        {
            paper.DueDate = request.DueDate.Trim();
        }
        var updatedDueDateUtc = ParseUtcDateTime(request.DueDateUtc);
        if (updatedDueDateUtc.HasValue)
        {
            paper.DueDateUtc = updatedDueDateUtc;
        }

        await _context.SaveChangesAsync();

        return Ok(paper);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeletePaper(string id)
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

        var paper = await _context.Papers.FindAsync(id);
        if (paper == null)
        {
            return NotFound();
        }

        // Also delete any submissions, exam sessions, or stored files associated with this paper
        var submissions = await _context.Submissions.Where(s => s.PaperId == id).ToListAsync();
        var fileIdsToDelete = new HashSet<string>(StringComparer.Ordinal);

        CollectFileIds(paper.PdfUrl, fileIdsToDelete);
        foreach (var sub in submissions)
        {
            CollectFileIds(sub.FilePath, fileIdsToDelete);
        }

        if (fileIdsToDelete.Count > 0)
        {
            var files = await _context.StoredFiles.Where(f => fileIdsToDelete.Contains(f.Id)).ToListAsync();
            _context.StoredFiles.RemoveRange(files);
        }

        _context.Submissions.RemoveRange(submissions);

        var sessions = await _context.ExamSessions.Where(s => s.PaperId == id).ToListAsync();
        _context.ExamSessions.RemoveRange(sessions);

        _context.Papers.Remove(paper);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private static void CollectFileIds(string? url, HashSet<string> target)
    {
        if (string.IsNullOrWhiteSpace(url)) return;

        if (url.StartsWith("/api/files/gallery", StringComparison.OrdinalIgnoreCase))
        {
            var qIdx = url.IndexOf('?');
            if (qIdx >= 0)
            {
                var query = QueryHelpers.ParseQuery(url.Substring(qIdx));
                if (query.TryGetValue("ids", out var idsVal))
                {
                    foreach (var rawId in idsVal.ToString().Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                    {
                        target.Add(rawId);
                    }
                }
            }
            return;
        }

        if (url.StartsWith("/api/files/", StringComparison.OrdinalIgnoreCase))
        {
            var id = url.Substring("/api/files/".Length).Split('?')[0].Trim();
            if (!string.IsNullOrWhiteSpace(id))
            {
                target.Add(id);
            }
        }
    }
}
