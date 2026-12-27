using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace CombinedMaths.Api.Models;

public class Paper
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Section { get; set; } = "Full Papers";
    public string CourseName { get; set; } = "Combined Mathematics 2026 (A/L)";
    // "TIMED_EXAM" (question paper PDF + strict timer) | "SUBMISSION_LINK" (no teacher PDF, open upload until deadline)
    public string PaperMode { get; set; } = "TIMED_EXAM";
    public int DurationMinutes { get; set; }
    public int GracePeriodMinutes { get; set; } = 15;
    public string OpenedDate { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public DateTime? DueDateUtc { get; set; }
    public string PdfUrl { get; set; } = string.Empty;
    public string PdfFileName { get; set; } = string.Empty;
    public string PdfFileSize { get; set; } = "2.5 MB";
    public string Instructions { get; set; } = string.Empty;
    public int TotalMarks { get; set; } = 100;

    // Visibility control: "ALL" (all registered students) | "SELECTED" (only AssignedStudentIds)
    public string Visibility { get; set; } = "ALL";

    [JsonIgnore]
    public string AssignedStudentIdsJson { get; set; } = "[]";

    [NotMapped]
    public List<string> AssignedStudentIds
    {
        get
        {
            if (string.IsNullOrWhiteSpace(AssignedStudentIdsJson))
            {
                return new List<string>();
            }
            try
            {
                return JsonSerializer.Deserialize<List<string>>(AssignedStudentIdsJson) ?? new List<string>();
            }
            catch
            {
                return new List<string>();
            }
        }
        set
        {
            AssignedStudentIdsJson = JsonSerializer.Serialize(value ?? new List<string>());
        }
    }

    public bool IsSubmissionLink() =>
        string.Equals(PaperMode, "SUBMISSION_LINK", StringComparison.OrdinalIgnoreCase);

    public bool CanStudentAccess(string? userId)
    {
        if (string.IsNullOrWhiteSpace(Visibility) ||
            string.Equals(Visibility, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        if (string.IsNullOrWhiteSpace(userId))
        {
            return false;
        }

        return AssignedStudentIds.Contains(userId, StringComparer.Ordinal);
    }
}

