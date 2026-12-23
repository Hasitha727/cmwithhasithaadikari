using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using CombinedMaths.Api.Data;
using CombinedMaths.Api.DTOs;
using CombinedMaths.Api.Models;
using CombinedMaths.Api.Services;

namespace CombinedMaths.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly TokenService _tokens;

    public AuthController(AppDbContext context, TokenService tokens)
    {
        _context = context;
        _tokens = tokens;
    }

    private static object BuildAuthResponse(User user, string token) => new
    {
        id = user.Id,
        name = user.Name,
        role = user.Role,
        roleTitle = user.RoleTitle,
        email = user.Email,
        phoneNumber = user.PhoneNumber,
        indexNo = user.IndexNo,
        initials = user.Initials,
        createdAt = user.CreatedAt,
        token
    };

    [HttpGet("me")]
    public async Task<ActionResult> GetCurrentUser()
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        var user = await _context.Users.FindAsync(auth.UserId);
        if (user == null)
        {
            return Unauthorized(new { message = "Session is no longer valid." });
        }

        var freshToken = _tokens.CreateToken(user);
        return Ok(BuildAuthResponse(user, freshToken));
    }

    [HttpPost("login-credentials")]
    public async Task<ActionResult> LoginWithCredentials([FromBody] LoginCredentialsRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Identifier) || string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { message = "Username/Email and Password are required." });
        }

        var trimmed = request.Identifier.Trim();
        var user = await _context.Users
            .Where(u =>
                u.Email.ToLower() == trimmed.ToLower() ||
                (u.IndexNo != null && u.IndexNo.ToLower() == trimmed.ToLower())
            )
            .OrderByDescending(u => u.Role == "teacher")
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return BadRequest(new { message = "Invalid email or index number." });
        }

        if (!PasswordHasher.Verify(request.Password, user.Password, out var needsRehash))
        {
            return BadRequest(new { message = "Incorrect password." });
        }

        if (needsRehash)
        {
            user.Password = PasswordHasher.Hash(request.Password);
            await _context.SaveChangesAsync();
        }

        var token = _tokens.CreateToken(user);
        return Ok(BuildAuthResponse(user, token));
    }

    [HttpPost("register")]
    public async Task<ActionResult> Register([FromBody] RegisterStudentRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) ||
            string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.IndexNo) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { message = "Please fill in all required fields." });
        }

        if (request.Password.Length < 4)
        {
            return BadRequest(new { message = "Password must be at least 4 characters long." });
        }

        var emailLower = request.Email.Trim().ToLowerInvariant();
        var indexTrimmed = request.IndexNo.Trim();

        var exists = await _context.Users.AnyAsync(u =>
            u.Email.ToLower() == emailLower ||
            (u.IndexNo != null && u.IndexNo.ToLower() == indexTrimmed.ToLower())
        );

        if (exists)
        {
            return BadRequest(new { message = "An account with this Email or Index Number already exists." });
        }

        // Generate Initials
        var parts = request.Name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var initials = parts.Length switch
        {
            0 => "ST",
            1 => parts[0][0].ToString().ToUpperInvariant(),
            _ => (parts[0][0].ToString() + parts[^1][0].ToString()).ToUpperInvariant()
        };

        var user = new User
        {
            Id = $"usr-student-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Name = request.Name.Trim(),
            Email = emailLower,
            PhoneNumber = request.PhoneNumber?.Trim(),
            IndexNo = indexTrimmed,
            Role = "student",
            RoleTitle = "Student (Combined Maths)",
            Initials = initials,
            Password = PasswordHasher.Hash(request.Password),
            CreatedAt = DateTime.UtcNow
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        var token = _tokens.CreateToken(user);
        return Ok(BuildAuthResponse(user, token));
    }

    [HttpPost("change-password")]
    public async Task<ActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        var auth = _tokens.GetFromRequest(Request);
        if (auth == null)
        {
            return Unauthorized(new { message = "Authentication required." });
        }

        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
        {
            return BadRequest(new { message = "Current password and new password are required." });
        }

        if (request.NewPassword.Length < 6)
        {
            return BadRequest(new { message = "New password must be at least 6 characters long." });
        }

        var user = await _context.Users.FindAsync(auth.UserId);
        if (user == null)
        {
            return Unauthorized(new { message = "User not found." });
        }

        if (!PasswordHasher.Verify(request.CurrentPassword, user.Password, out _))
        {
            return BadRequest(new { message = "Current password is incorrect." });
        }

        user.Password = PasswordHasher.Hash(request.NewPassword);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Password updated successfully." });
    }

    // Teacher-only: list all registered students (passwords are NEVER exposed)
    [HttpGet("students")]
    public async Task<ActionResult<IEnumerable<User>>> GetStudents()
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

        var students = await _context.Users
            .Where(u => u.Role == "student")
            .OrderByDescending(u => u.CreatedAt)
            .ToListAsync();

        return Ok(students);
    }

    // Teacher-only: reset a student's password if forgotten
    [HttpPost("students/{id}/reset-password")]
    public async Task<ActionResult> ResetStudentPassword(string id, [FromBody] ResetStudentPasswordRequest request)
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

        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 4)
        {
            return BadRequest(new { message = "Password must be at least 4 characters long." });
        }

        var student = await _context.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "student");
        if (student == null)
        {
            return NotFound(new { message = "Student not found." });
        }

        student.Password = PasswordHasher.Hash(request.NewPassword);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Student password reset successfully." });
    }

    // Teacher-only: delete a student account (useful to clean test accounts)
    [HttpDelete("students/{id}")]
    public async Task<IActionResult> DeleteStudent(string id)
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

        var student = await _context.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "student");
        if (student == null)
        {
            return NotFound(new { message = "Student not found." });
        }

        // Remove this student from any paper's AssignedStudentIds list
        var restrictedPapers = await _context.Papers
            .Where(p => p.Visibility == "SELECTED")
            .ToListAsync();
        foreach (var paper in restrictedPapers)
        {
            var ids = paper.AssignedStudentIds;
            if (ids.Remove(student.Id))
            {
                paper.AssignedStudentIds = ids;
            }
        }

        _context.Users.Remove(student);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
