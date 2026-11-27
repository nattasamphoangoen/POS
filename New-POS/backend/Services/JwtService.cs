using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using CoffeePos.Api.Models;
using Microsoft.IdentityModel.Tokens;

namespace CoffeePos.Api.Services;

public class JwtService(IConfiguration config)
{
    public string GenerateToken(User user)
    {
        var key = config["Jwt:Key"] ?? throw new InvalidOperationException("JWT Key not configured");
        var issuer = config["Jwt:Issuer"] ?? "CoffeePos.Api";
        var audience = config["Jwt:Audience"] ?? "CoffeePos.Client";
        var expiresHours = int.TryParse(config["Jwt:ExpiresHours"], out var h) ? h : 12;

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Username),
            new Claim("fullName", user.FullName),
            new Claim(ClaimTypes.Role, user.Role)
        };

        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(expiresHours),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
