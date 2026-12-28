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
public class SubmissionsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly TokenService _tokens;

    public SubmissionsController(AppDbContext context, TokenService tokens)
    {
        _context = context;
        _tokens = tokens;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Submission>>> GetSubmissions([FromQuery] string? paperId, [FromQuery] string? studentIndex)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var query = _context.Submissions.AsQueryable();

        if (!string.IsNullOrEmpty(paperId))
        {
            query = query.Where(s => s.PaperId == paperId);
        }

        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        if (!isTeacher)
        {
            // Students can ONLY view their own submissions
            var myIndex = auth.IndexNo ?? string.Empty;
            query = query.Where(s => s.StudentIndex == myIndex);
        }
        else if (!string.IsNullOrEmpty(studentIndex))
        {
            query = query.Where(s => s.StudentIndex == studentIndex);
        }

        var list = await query.ToListAsync();
        return Ok(list);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Submission>> GetSubmission(string id)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var submission = await _context.Submissions.FindAsync(id);
        if (submission == null)
        {
            return NotFound();
        }

        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        if (!isTeacher && !string.Equals(submission.StudentIndex, auth.IndexNo, StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Access denied." });
        }

        return Ok(submission);
    }

    [HttpPost]
    public async Task<ActionResult<Submission>> Submit([FromBody] SubmitAnswerRequest request)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        var paper = await _context.Papers.FindAsync(request.PaperId);
        if (paper == null)
        {
            return NotFound(new { message = "Paper not found." });
        }
        if (!isTeacher && !paper.CanStudentAccess(auth.UserId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "You do not have access to this paper." });
        }

        var effectiveStudentIndex = isTeacher ? request.StudentIndex : (auth.IndexNo ?? request.StudentIndex);

        if (string.IsNullOrWhiteSpace(request.FilePath))
        {
            return BadRequest(new { message = "Answer file upload is required before submitting." });
        }

        var now = DateTime.UtcNow;

        // Check if previous submission exists
        var existing = await _context.Submissions
            .FirstOrDefaultAsync(s => s.PaperId == request.PaperId && s.StudentIndex == effectiveStudentIndex);

        string status = "ON_TIME";
        int durationTaken = 1;
        int tabSwitches = request.TabSwitches;

        if (paper.IsSubmissionLink())
        {
            if (!isTeacher && paper.DueDateUtc.HasValue && now > paper.DueDateUtc.Value)
            {
                return BadRequest(new { message = "The submission deadline has passed." });
            }

            if (!isTeacher && existing != null && existing.Marks.HasValue)
            {
                return BadRequest(new { message = "This submission has already been graded and cannot be changed." });
            }

            status = "ON_TIME";
            durationTaken = 0;
            tabSwitches = 0;
        }
        else
        {
            // Check if there is an active session for timed exams
            var session = await _context.ExamSessions
                .Where(s => s.PaperId == request.PaperId && s.StudentIndex == effectiveStudentIndex && s.IsActive)
                .OrderByDescending(s => s.StartedAt)
                .FirstOrDefaultAsync();

            if (session != null)
            {
                tabSwitches = Math.Max(tabSwitches, session.TabSwitches);
                durationTaken = (int)Math.Max(1, Math.Round((now - session.StartedAt).TotalMinutes));

                if (now > session.HardCutoffAt)
                {
                    status = "DISQUALIFIED";
                }
                else if (now > session.WritingEndsAt)
                {
                    status = "LATE";
                }

                // Close session
                session.IsActive = false;
            }
        }

        var submissionId = existing?.Id ?? $"sub-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";

        // If replacing a previous file/gallery, delete old orphaned files from StoredFiles to save database space
        if (existing != null &&
            !string.IsNullOrWhiteSpace(existing.FilePath) &&
            !string.Equals(existing.FilePath, request.FilePath, StringComparison.Ordinal))
        {
            var oldIds = ExtractFileIds(existing.FilePath);
            var newIds = ExtractFileIds(request.FilePath);
            oldIds.ExceptWith(newIds);
            if (oldIds.Count > 0)
            {
                var orphanedFiles = await _context.StoredFiles
                    .Where(f => oldIds.Contains(f.Id))
                    .ToListAsync();
                if (orphanedFiles.Count > 0)
                {
                    _context.StoredFiles.RemoveRange(orphanedFiles);
                }
            }
        }

        var submission = existing ?? new Submission();
        submission.Id = submissionId;
        submission.PaperId = request.PaperId;
        submission.StudentName = request.StudentName;
        submission.StudentIndex = effectiveStudentIndex;
        submission.StudentEmail = request.StudentEmail;
        var slTime = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(5.5));
        submission.SubmittedAt = slTime.ToString("dddd, d MMMM yyyy, h:mm tt");
        submission.Status = status;
        submission.DurationTakenMins = durationTaken;
        submission.FileName = request.FileName;
        submission.FilePath = request.FilePath;
        submission.FileSizeMb = request.FileSizeMb;
        submission.FilesCount = request.FilesCount;
        submission.TabSwitches = tabSwitches;
        submission.Marks = existing?.Marks;
        submission.Feedback = status == "DISQUALIFIED"
            ? "Grace period time limit violated."
            : (existing?.Feedback ?? "Pending lecturer review");

        if (existing == null)
        {
            _context.Submissions.Add(submission);
        }

        await _context.SaveChangesAsync();

        return Ok(submission);
    }

    [HttpPut("{id}/grade")]
    public async Task<ActionResult<Submission>> Grade(string id, [FromBody] GradeSubmissionRequest request)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }
        if (!string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Access denied." });
        }

        var submission = await _context.Submissions.FindAsync(id);
        if (submission == null)
        {
            return NotFound(new { message = "Submission not found" });
        }

        submission.Marks = request.Marks;
        submission.Feedback = request.Feedback;

        await _context.SaveChangesAsync();

        return Ok(submission);
    }

    private static HashSet<string> ExtractFileIds(string? url)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        if (string.IsNullOrWhiteSpace(url)) return ids;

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
                        ids.Add(rawId);
                    }
                }
            }
            return ids;
        }

        if (url.StartsWith("/api/files/", StringComparison.OrdinalIgnoreCase))
        {
            var id = url.Substring("/api/files/".Length).Split('?')[0].Trim();
            if (!string.IsNullOrWhiteSpace(id))
            {
                ids.Add(id);
            }
        }

        return ids;
    }
}
