using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using CombinedMaths.Api.Data;
using CombinedMaths.Api.DTOs;
using CombinedMaths.Api.Models;
using CombinedMaths.Api.Services;

namespace CombinedMaths.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ExamSessionsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly TokenService _tokens;

    public ExamSessionsController(AppDbContext context, TokenService tokens)
    {
        _context = context;
        _tokens = tokens;
    }

    [HttpGet("active")]
    public async Task<ActionResult<ExamSession?>> GetActiveSession([FromQuery] string studentIndex, [FromQuery] string paperId)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        var effectiveIndex = isTeacher ? studentIndex : (auth.IndexNo ?? studentIndex);

        var session = await _context.ExamSessions
            .Where(s => s.StudentIndex == effectiveIndex && s.PaperId == paperId && s.IsActive)
            .OrderByDescending(s => s.StartedAt)
            .FirstOrDefaultAsync();

        return Ok(session);
    }

    [HttpPost("start")]
    public async Task<ActionResult<ExamSession>> Start([FromBody] StartExamRequest request)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var paper = await _context.Papers.FindAsync(request.PaperId);
        if (paper == null)
        {
            return NotFound(new { message = "Paper not found" });
        }

        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        if (!isTeacher && !paper.CanStudentAccess(auth.UserId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "You do not have access to this paper." });
        }

        if (paper.IsSubmissionLink())
        {
            return BadRequest(new { message = "This item is an open submission link and does not require starting a timed exam." });
        }

        var effectiveIndex = isTeacher ? request.StudentIndex : (auth.IndexNo ?? request.StudentIndex);

        // Close any existing active sessions for this student & paper
        var existingSessions = await _context.ExamSessions
            .Where(s => s.StudentIndex == effectiveIndex && s.PaperId == request.PaperId && s.IsActive)
            .ToListAsync();

        foreach (var s in existingSessions)
        {
            s.IsActive = false;
        }

        var now = DateTime.UtcNow;
        var writingEndsAt = now.AddMinutes(paper.DurationMinutes);
        var hardCutoffAt = now.AddMinutes(paper.DurationMinutes + paper.GracePeriodMinutes);

        var session = new ExamSession
        {
            PaperId = paper.Id,
            StudentIndex = effectiveIndex,
            StartedAt = now,
            WritingEndsAt = writingEndsAt,
            HardCutoffAt = hardCutoffAt,
            DurationMinutes = paper.DurationMinutes,
            GracePeriodMinutes = paper.GracePeriodMinutes,
            TabSwitches = 0,
            IsActive = true
        };

        _context.ExamSessions.Add(session);
        await _context.SaveChangesAsync();

        return Ok(session);
    }

    [HttpPost("{id}/tab-switch")]
    public async Task<ActionResult<ExamSession>> LogTabSwitch(int id)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var session = await _context.ExamSessions.FindAsync(id);
        if (session == null)
        {
            return NotFound(new { message = "Session not found" });
        }

        var isTeacher = string.Equals(auth.Role, "teacher", StringComparison.OrdinalIgnoreCase);
        if (!isTeacher && !string.Equals(session.StudentIndex, auth.IndexNo, StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Access denied." });
        }

        session.TabSwitches += 1;
        await _context.SaveChangesAsync();

        return Ok(session);
    }
}
