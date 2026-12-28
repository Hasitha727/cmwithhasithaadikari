using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using CombinedMaths.Api.Data;
using CombinedMaths.Api.DTOs;
using CombinedMaths.Api.Models;
using CombinedMaths.Api.Services;

namespace CombinedMaths.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SettingsController : ControllerBase
{
    public const string ExamTargetYearKey = "exam_target_year";
    public const string ExamTargetDateKey = "exam_target_date";
    public const int DefaultTargetYear = 2027;
    public const string DefaultExamDate = "2027-08-09"; // Monday, 9 August 2027

    private readonly AppDbContext _context;
    private readonly TokenService _tokens;

    public SettingsController(AppDbContext context, TokenService tokens)
    {
        _context = context;
        _tokens = tokens;
    }

    [HttpGet("exam-countdown")]
    public async Task<IActionResult> GetExamCountdown()
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var settings = await _context.PortalSettings
            .Where(s => s.Key == ExamTargetYearKey || s.Key == ExamTargetDateKey)
            .ToDictionaryAsync(s => s.Key, s => s.Value);

        var targetYear = settings.TryGetValue(ExamTargetYearKey, out var yrRaw) &&
                         int.TryParse(yrRaw, out var parsedYr) &&
                         parsedYr is >= 2024 and <= 2045
            ? parsedYr
            : DefaultTargetYear;

        var examDate = settings.TryGetValue(ExamTargetDateKey, out var dateRaw) &&
                       DateOnly.TryParseExact(dateRaw, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _)
            ? dateRaw
            : DefaultExamDate;

        return Ok(new { targetYear, examDate });
    }

    [HttpPut("exam-countdown")]
    public async Task<IActionResult> UpdateExamCountdown([FromBody] UpdateExamDateRequest request)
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

        if (request.TargetYear is < 2024 or > 2045)
        {
            return BadRequest(new { message = "Please enter a valid A/L exam year." });
        }

        var trimmedDate = request.ExamDate?.Trim() ?? string.Empty;
        if (!DateOnly.TryParseExact(trimmedDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
        {
            return BadRequest(new { message = "Please select a valid exam start date (YYYY-MM-DD)." });
        }

        await UpsertSettingAsync(ExamTargetYearKey, request.TargetYear.ToString(CultureInfo.InvariantCulture));
        await UpsertSettingAsync(ExamTargetDateKey, trimmedDate);
        await _context.SaveChangesAsync();

        return Ok(new { targetYear = request.TargetYear, examDate = trimmedDate });
    }

    private async Task UpsertSettingAsync(string key, string value)
    {
        var existing = await _context.PortalSettings.FindAsync(key);
        if (existing == null)
        {
            _context.PortalSettings.Add(new PortalSetting
            {
                Key = key,
                Value = value,
                UpdatedAt = DateTime.UtcNow
            });
        }
        else
        {
            existing.Value = value;
            existing.UpdatedAt = DateTime.UtcNow;
        }
    }
}
