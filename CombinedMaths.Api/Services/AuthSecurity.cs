using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using CombinedMaths.Api.Models;

namespace CombinedMaths.Api.Services;

public static class PasswordHasher
{
    private const string Prefix = "pbkdf2$";
    private const int Iterations = 100_000;
    private const int SaltSize = 16;
    private const int HashSize = 32;

    public static bool IsHashed(string? storedPassword) =>
        !string.IsNullOrEmpty(storedPassword) && storedPassword.StartsWith(Prefix, StringComparison.Ordinal);

    public static string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var hash = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            salt,
            Iterations,
            HashAlgorithmName.SHA256,
            HashSize);

        return $"{Prefix}{Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public static bool Verify(string password, string storedPassword, out bool needsRehash)
    {
        needsRehash = false;
        if (string.IsNullOrEmpty(storedPassword))
        {
            return false;
        }

        if (!IsHashed(storedPassword))
        {
            // Legacy plaintext comparison for existing accounts; upgrade on login
            var matchesLegacy = CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(password),
                Encoding.UTF8.GetBytes(storedPassword));
            needsRehash = matchesLegacy;
            return matchesLegacy;
        }

        var parts = storedPassword.Split('$');
        if (parts.Length != 3)
        {
            return false;
        }

        try
        {
            var salt = Convert.FromBase64String(parts[1]);
            var expectedHash = Convert.FromBase64String(parts[2]);
            var actualHash = Rfc2898DeriveBytes.Pbkdf2(
                Encoding.UTF8.GetBytes(password),
                salt,
                Iterations,
                HashAlgorithmName.SHA256,
                expectedHash.Length);

            return CryptographicOperations.FixedTimeEquals(actualHash, expectedHash);
        }
        catch
        {
            return false;
        }
    }
}

public record AuthTokenPayload(
    string UserId,
    string Role,
    string? IndexNo,
    string Email,
    long Exp
);

public class TokenService
{
    private readonly byte[] _secretKey;

    public TokenService(IConfiguration configuration)
    {
        var explicitSecret = Environment.GetEnvironmentVariable("AUTH_SECRET")?.Trim();
        var dbSecret = Environment.GetEnvironmentVariable("DATABASE_URL")?.Trim();
        var fallback = configuration.GetConnectionString("DefaultConnection") ?? "combined-maths-local-dev";
        var rawSecret = !string.IsNullOrWhiteSpace(explicitSecret)
            ? explicitSecret
            : $"cm-portal-hmac-v1::{(!string.IsNullOrWhiteSpace(dbSecret) ? dbSecret : fallback)}";

        _secretKey = SHA256.HashData(Encoding.UTF8.GetBytes(rawSecret));
    }

    public string CreateToken(User user)
    {
        var payload = new AuthTokenPayload(
            UserId: user.Id,
            Role: user.Role,
            IndexNo: user.IndexNo,
            Email: user.Email,
            Exp: DateTimeOffset.UtcNow.AddDays(30).ToUnixTimeSeconds()
        );

        var payloadJson = JsonSerializer.Serialize(payload);
        var payloadB64 = Base64UrlEncode(Encoding.UTF8.GetBytes(payloadJson));
        var signature = ComputeSignature(payloadB64);
        return $"{payloadB64}.{signature}";
    }

    public AuthTokenPayload? ValidateToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        var parts = token.Split('.');
        if (parts.Length != 2)
        {
            return null;
        }

        var expectedSig = ComputeSignature(parts[0]);
        var sigBytes = Encoding.UTF8.GetBytes(parts[1]);
        var expectedBytes = Encoding.UTF8.GetBytes(expectedSig);

        if (!CryptographicOperations.FixedTimeEquals(sigBytes, expectedBytes))
        {
            return null;
        }

        try
        {
            var payloadBytes = Base64UrlDecode(parts[0]);
            var payload = JsonSerializer.Deserialize<AuthTokenPayload>(payloadBytes);
            if (payload == null || payload.Exp < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
            {
                return null;
            }
            return payload;
        }
        catch
        {
            return null;
        }
    }

    public AuthTokenPayload? GetFromRequest(HttpRequest request)
    {
        var authHeader = request.Headers.Authorization.FirstOrDefault();
        if (string.IsNullOrWhiteSpace(authHeader) ||
            !authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var token = authHeader.Substring("Bearer ".Length).Trim();
        return ValidateToken(token);
    }

    private string ComputeSignature(string data)
    {
        using var hmac = new HMACSHA256(_secretKey);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        return Base64UrlEncode(hash);
    }

    private static string Base64UrlEncode(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] Base64UrlDecode(string input)
    {
        var padded = input.Replace('-', '+').Replace('_', '/');
        switch (padded.Length % 4)
        {
            case 2: padded += "=="; break;
            case 3: padded += "="; break;
        }
        return Convert.FromBase64String(padded);
    }
}
