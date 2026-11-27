using CoffeePos.Api.Data;
using CoffeePos.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CoffeePos.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = RoleNames.SuperAdmin)]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;

    public UsersController(AppDbContext db)
    {
        _db = db;
    }

    public record CreateUserRequest(string Username, string Password, string FullName, string Role, string? Phone);
    public record UpdateUserRequest(string FullName, string Role, string? Phone, bool IsActive, string? NewPassword);

    private static readonly HashSet<string> ValidRoles = new()
    {
        RoleNames.SuperAdmin,
        RoleNames.Admin2,
        RoleNames.Admin1,
        RoleNames.User
    };

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var users = await _db.Users
            .AsNoTracking()
            .OrderBy(u => u.Id)
            .Select(u => new
            {
                u.Id,
                u.Username,
                u.FullName,
                u.Role,
                u.Phone,
                u.IsActive,
                u.CreatedAt
            })
            .ToListAsync();

        return Ok(users);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateUserRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password) || string.IsNullOrWhiteSpace(req.FullName))
            return BadRequest(new { message = "กรุณากรอกข้อมูลให้ครบถ้วน" });

        var role = req.Role?.Trim().ToLowerInvariant() ?? "";
        if (!ValidRoles.Contains(role))
            return BadRequest(new { message = "สิทธิ์การใช้งานไม่ถูกต้อง (superadmin, admin2, admin1, user)" });

        var username = req.Username.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Username.ToLower() == username))
            return Conflict(new { message = "ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว" });

        var user = new User
        {
            Username = username,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            FullName = req.FullName.Trim(),
            Role = role,
            Phone = req.Phone?.Trim(),
            IsActive = true
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new { user.Id, user.Username, user.FullName, user.Role, user.Phone, user.IsActive });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateUserRequest req)
    {
        var user = await _db.Users.FindAsync(id);
        if (user == null) return NotFound();

        var role = req.Role?.Trim().ToLowerInvariant() ?? user.Role;
        if (!ValidRoles.Contains(role))
            return BadRequest(new { message = "สิทธิ์การใช้งานไม่ถูกต้อง" });

        user.FullName = req.FullName.Trim();
        user.Role = role;
        user.Phone = req.Phone?.Trim();
        user.IsActive = req.IsActive;
        if (!string.IsNullOrWhiteSpace(req.NewPassword))
        {
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);
        }

        await _db.SaveChangesAsync();
        return Ok(new { user.Id, user.Username, user.FullName, user.Role, user.Phone, user.IsActive });
    }
}
