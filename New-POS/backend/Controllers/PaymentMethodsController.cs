using CoffeePos.Api.Data;
using CoffeePos.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CoffeePos.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = RoleNames.StaffRoles)]
public class PaymentMethodsController : ControllerBase
{
    private readonly AppDbContext _db;

    public PaymentMethodsController(AppDbContext db)
    {
        _db = db;
    }

    public record PaymentMethodUpsertRequest(string Code, string Name, string Type, bool IsActive = true, int DisplayOrder = 10);

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] bool includeInactive = false)
    {
        var query = _db.PaymentMethods.AsNoTracking().AsQueryable();
        if (!includeInactive) query = query.Where(p => p.IsActive);

        var methods = await query.OrderBy(p => p.DisplayOrder).ThenBy(p => p.Id).ToListAsync();
        return Ok(methods);
    }

    [Authorize(Roles = RoleNames.ManagerRoles)]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] PaymentMethodUpsertRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Code) || string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "กรุณาระบุรหัสและชื่อรูปแบบการชำระเงิน" });

        var code = req.Code.Trim().ToUpperInvariant().Replace(" ", "_");
        if (await _db.PaymentMethods.AnyAsync(p => p.Code == code))
            return Conflict(new { message = "รหัสรูปแบบการชำระเงินนี้มีอยู่แล้ว" });

        var method = new PaymentMethod
        {
            Code = code,
            Name = req.Name.Trim(),
            Type = string.IsNullOrWhiteSpace(req.Type) ? "other" : req.Type.Trim().ToLowerInvariant(),
            IsActive = req.IsActive,
            DisplayOrder = req.DisplayOrder
        };
        _db.PaymentMethods.Add(method);
        await _db.SaveChangesAsync();
        return Ok(method);
    }

    [Authorize(Roles = RoleNames.ManagerRoles)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] PaymentMethodUpsertRequest req)
    {
        var method = await _db.PaymentMethods.FindAsync(id);
        if (method == null) return NotFound();

        method.Name = req.Name.Trim();
        method.Type = string.IsNullOrWhiteSpace(req.Type) ? method.Type : req.Type.Trim().ToLowerInvariant();
        method.IsActive = req.IsActive;
        method.DisplayOrder = req.DisplayOrder;
        await _db.SaveChangesAsync();
        return Ok(method);
    }

    [Authorize(Roles = RoleNames.ManagerRoles)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var method = await _db.PaymentMethods.FindAsync(id);
        if (method == null) return NotFound();

        var isUsed = await _db.OrderPayments.AnyAsync(p => p.PaymentMethodId == id);
        if (isUsed)
        {
            method.IsActive = false;
            await _db.SaveChangesAsync();
            return Ok(new { message = "ช่องทางนี้ถูกใช้งานแล้ว ระบบได้ปิดการใช้งานแทนการลบ" });
        }

        _db.PaymentMethods.Remove(method);
        await _db.SaveChangesAsync();
        return Ok(new { message = "ลบรูปแบบการชำระเงินแล้ว" });
    }
}
