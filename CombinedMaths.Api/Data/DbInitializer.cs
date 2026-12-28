using Microsoft.EntityFrameworkCore;
using CombinedMaths.Api.Models;
using CombinedMaths.Api.Services;

namespace CombinedMaths.Api.Data;

public static class DbInitializer
{
    public static void Initialize(AppDbContext context)
    {
        context.Database.EnsureCreated();

        // Ensure StoredFiles table and Papers.Section column exist on previously created databases
        if (context.Database.IsNpgsql())
        {
            context.Database.ExecuteSqlRaw("""
                CREATE TABLE IF NOT EXISTS "StoredFiles" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_StoredFiles" PRIMARY KEY,
                    "FileName" TEXT NOT NULL,
                    "ContentType" TEXT NOT NULL,
                    "Folder" TEXT NOT NULL,
                    "Data" BYTEA NOT NULL,
                    "SizeBytes" BIGINT NOT NULL,
                    "CreatedAt" TIMESTAMPTZ NOT NULL
                );
                """);

            context.Database.ExecuteSqlRaw("""
                ALTER TABLE "Papers" ADD COLUMN IF NOT EXISTS "Section" TEXT NOT NULL DEFAULT 'Full Papers';
                """);

            context.Database.ExecuteSqlRaw("""
                ALTER TABLE "Papers" ADD COLUMN IF NOT EXISTS "Visibility" TEXT NOT NULL DEFAULT 'ALL';
                """);

            context.Database.ExecuteSqlRaw("""
                ALTER TABLE "Papers" ADD COLUMN IF NOT EXISTS "AssignedStudentIdsJson" TEXT NOT NULL DEFAULT '[]';
                """);

            context.Database.ExecuteSqlRaw("""
                ALTER TABLE "Papers" ADD COLUMN IF NOT EXISTS "PaperMode" TEXT NOT NULL DEFAULT 'TIMED_EXAM';
                """);

            context.Database.ExecuteSqlRaw("""
                ALTER TABLE "Papers" ADD COLUMN IF NOT EXISTS "DueDateUtc" TIMESTAMPTZ NULL;
                """);

            context.Database.ExecuteSqlRaw("""
                CREATE TABLE IF NOT EXISTS "PortalSettings" (
                    "Key" TEXT NOT NULL CONSTRAINT "PK_PortalSettings" PRIMARY KEY,
                    "Value" TEXT NOT NULL,
                    "UpdatedAt" TIMESTAMPTZ NOT NULL
                );
                """);
        }
        else if (context.Database.IsSqlite())
        {
            context.Database.ExecuteSqlRaw("""
                CREATE TABLE IF NOT EXISTS "StoredFiles" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_StoredFiles" PRIMARY KEY,
                    "FileName" TEXT NOT NULL,
                    "ContentType" TEXT NOT NULL,
                    "Folder" TEXT NOT NULL,
                    "Data" BLOB NOT NULL,
                    "SizeBytes" INTEGER NOT NULL,
                    "CreatedAt" TEXT NOT NULL
                );
                """);

            context.Database.ExecuteSqlRaw("""
                CREATE TABLE IF NOT EXISTS "PortalSettings" (
                    "Key" TEXT NOT NULL CONSTRAINT "PK_PortalSettings" PRIMARY KEY,
                    "Value" TEXT NOT NULL,
                    "UpdatedAt" TEXT NOT NULL
                );
                """);

            var conn = context.Database.GetDbConnection();
            var wasClosed = conn.State == System.Data.ConnectionState.Closed;
            if (wasClosed)
            {
                conn.Open();
            }

            try
            {
                var existingColumns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = """PRAGMA table_info("Papers");""";
                    using var reader = cmd.ExecuteReader();
                    while (reader.Read())
                    {
                        var colName = reader["name"]?.ToString();
                        if (!string.IsNullOrEmpty(colName))
                        {
                            existingColumns.Add(colName);
                        }
                    }
                }

                if (!existingColumns.Contains("Section"))
                {
                    context.Database.ExecuteSqlRaw("""
                        ALTER TABLE "Papers" ADD COLUMN "Section" TEXT NOT NULL DEFAULT 'Full Papers';
                        """);
                }

                if (!existingColumns.Contains("Visibility"))
                {
                    context.Database.ExecuteSqlRaw("""
                        ALTER TABLE "Papers" ADD COLUMN "Visibility" TEXT NOT NULL DEFAULT 'ALL';
                        """);
                }

                if (!existingColumns.Contains("AssignedStudentIdsJson"))
                {
                    context.Database.ExecuteSqlRaw("""
                        ALTER TABLE "Papers" ADD COLUMN "AssignedStudentIdsJson" TEXT NOT NULL DEFAULT '[]';
                        """);
                }

                if (!existingColumns.Contains("PaperMode"))
                {
                    context.Database.ExecuteSqlRaw("""
                        ALTER TABLE "Papers" ADD COLUMN "PaperMode" TEXT NOT NULL DEFAULT 'TIMED_EXAM';
                        """);
                }

                if (!existingColumns.Contains("DueDateUtc"))
                {
                    context.Database.ExecuteSqlRaw("""
                        ALTER TABLE "Papers" ADD COLUMN "DueDateUtc" TEXT NULL;
                        """);
                }
            }
            finally
            {
                if (wasClosed)
                {
                    conn.Close();
                }
            }
        }

        // Ensure teacher account exists & apply optional Render env overrides (TEACHER_EMAIL / TEACHER_PASSWORD)
        var envTeacherEmail = Environment.GetEnvironmentVariable("TEACHER_EMAIL")?.Trim().ToLowerInvariant();
        var envTeacherPassword = Environment.GetEnvironmentVariable("TEACHER_PASSWORD")?.Trim();

        var existingTeacher = context.Users.FirstOrDefault(u => u.Role == "teacher");
        if (existingTeacher == null)
        {
            var teacher = new User
            {
                Id = "usr-teacher-01",
                Name = "Hasitha Adikari",
                Role = "teacher",
                RoleTitle = "B.Sc.(Hons) IT&M • University of Moratuwa",
                Email = !string.IsNullOrWhiteSpace(envTeacherEmail) ? envTeacherEmail : "teacher@maths.lk",
                PhoneNumber = "0725153887",
                Initials = "HA",
                Password = PasswordHasher.Hash(!string.IsNullOrWhiteSpace(envTeacherPassword) ? envTeacherPassword : "admin"),
                CreatedAt = DateTime.UtcNow
            };

            context.Users.Add(teacher);
            context.SaveChanges();
        }
        else
        {
            var updatedTeacher = false;
            if (existingTeacher.Name == "Teacher / Course Lecturer")
            {
                existingTeacher.Name = "Hasitha Adikari";
                existingTeacher.RoleTitle = "B.Sc.(Hons) IT&M • University of Moratuwa";
                existingTeacher.PhoneNumber = "0725153887";
                existingTeacher.Initials = "HA";
                updatedTeacher = true;
            }
            if (!string.IsNullOrWhiteSpace(envTeacherEmail) && existingTeacher.Email != envTeacherEmail)
            {
                existingTeacher.Email = envTeacherEmail;
                updatedTeacher = true;
            }
            if (!string.IsNullOrWhiteSpace(envTeacherPassword) &&
                !PasswordHasher.Verify(envTeacherPassword, existingTeacher.Password, out _))
            {
                existingTeacher.Password = PasswordHasher.Hash(envTeacherPassword);
                updatedTeacher = true;
            }
            if (updatedTeacher)
            {
                context.SaveChanges();
            }

            // Remove any duplicate non-teacher (test student) account that shares the teacher's email
            var teacherEmailLower = existingTeacher.Email.Trim().ToLowerInvariant();
            var conflictingStudents = context.Users
                .Where(u => u.Role != "teacher" && u.Email.ToLower() == teacherEmailLower)
                .ToList();
            if (conflictingStudents.Count > 0)
            {
                context.Users.RemoveRange(conflictingStudents);
                context.SaveChanges();
            }
        }

        // Automatically upgrade any legacy plaintext passwords in DB to PBKDF2-SHA256 hashes
        var legacyUsers = context.Users.ToList().Where(u => !PasswordHasher.IsHashed(u.Password)).ToList();
        if (legacyUsers.Count > 0)
        {
            foreach (var u in legacyUsers)
            {
                u.Password = PasswordHasher.Hash(u.Password);
            }
            context.SaveChanges();
        }
    }
}
