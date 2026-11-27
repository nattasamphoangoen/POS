using System.Security.Claims;
using CoffeePos.Api.Data;
using CoffeePos.Api.Models;
using CoffeePos.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CoffeePos.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class QrSettingsController(
    AppDbContext db,
    PromptPayService promptPayService,
    IWebHostEnvironment env) : ControllerBase
{
    public class UploadQrForm
    {
        public string Label { get; set; } = "PromptPay หลักของร้าน";
        public string? AccountName { get; set; }
        public string? PromptPayId { get; set; }
        public string? RawEmvPayload { get; set; }
        public IFormFile? QrImage { get; set; }
    }

    public record GenerateQrRequest(decimal Amount);

    [Authorize(Roles = Roles.StaffOnly)]
    [HttpGet("active")]
    public async Task<IActionResult> GetActive()
    {
        var active = await db.QrSettings
            .Where(q => q.IsActive)
            .OrderByDescending(q => q.UpdatedAt)
            .Select(q => new
            {
                q.Id,
                q.Label,
                q.AccountName,
                q.PromptPayId,
                HasRawEmvPayload = !string.IsNullOrEmpty(q.RawEmvPayload),
                q.RawEmvPayload,
                q.OriginalImageUrl,
                q.UpdatedAt
            })
            .FirstOrDefaultAsync();

        if (active is null)
            return NotFound(new { message = "ยังไม่ได้ตั้งค่า PromptPay QR Code" });

        return Ok(active);
    }

    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpGet]
    public async Task<IActionResult> GetHistory()
    {
        var list = await db.QrSettings
            .Include(q => q.UploadedByUser)
            .OrderByDescending(q => q.UpdatedAt)
            .Select(q => new
            {
                q.Id,
                q.Label,
                q.AccountName,
                q.PromptPayId,
                HasRawEmvPayload = !string.IsNullOrEmpty(q.RawEmvPayload),
                q.OriginalImageUrl,
                q.IsActive,
                UploadedBy = q.UploadedByUser != null ? q.UploadedByUser.FullName : null,
                q.UpdatedAt
            })
            .ToListAsync();

        return Ok(list);
    }

    /// <summary>
    /// Superadmin (เจ้าของร้าน) only: Upload existing PromptPay QR image + decoded EMV payload or PromptPay ID.
    /// </summary>
    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpPost("upload")]
    [RequestSizeLimit(10_485_760)]
    public async Task<IActionResult> Upload([FromForm] UploadQrForm form)
    {
        string? imageUrl = null;
        if (form.QrImage is { Length: > 0 })
        {
            var ext = Path.GetExtension(form.QrImage.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp"))
                return BadRequest(new { message = "รองรับเฉพาะไฟล์รูปภาพ .png, .jpg, .jpeg, .webp" });

            var uploadDir = Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "uploads", "qr");
            Directory.CreateDirectory(uploadDir);

            var fileName = $"promptpay_{DateTime.UtcNow:yyyyMMddHHmmss}_{Guid.NewGuid():N}{ext}";
            var fullPath = Path.Combine(uploadDir, fileName);
            await using var stream = System.IO.File.Create(fullPath);
            await form.QrImage.CopyToAsync(stream);
            imageUrl = $"/uploads/qr/{fileName}";
        }

        var rawEmv = string.IsNullOrWhiteSpace(form.RawEmvPayload) ? null : form.RawEmvPayload.Trim();
        var promptPayId = string.IsNullOrWhiteSpace(form.PromptPayId) ? null : form.PromptPayId.Trim();

        if (rawEmv is not null && !promptPayService.IsValidEmvPayload(rawEmv))
            return BadRequest(new { message = "ข้อมูล EMVCo QR Code ไม่ใช่รูปแบบ PromptPay ที่ถูกต้อง" });

        if (rawEmv is not null && promptPayId is null)
        {
            promptPayId = promptPayService.ExtractPromptPayIdFromEmv(rawEmv);
        }

        if (rawEmv is null && promptPayId is null && imageUrl is null)
            return BadRequest(new { message = "กรุณาอัปโหลดรูป QR Code พร้อมเพย์ หรือระบุหมายเลขพร้อมเพย์" });

        // Test amount-locked payload generation if EMV or PromptPayId is provided
        if (rawEmv is not null || promptPayId is not null)
        {
            try
            {
                _ = promptPayService.GenerateAmountLockedPayload(rawEmv, promptPayId, 1.00m);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        // Deactivate previous active QR settings
        var existingActives = await db.QrSettings.Where(q => q.IsActive).ToListAsync();
        foreach (var item in existingActives)
        {
            item.IsActive = false;
        }

        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        int.TryParse(userIdStr, out var userId);

        var setting = new QrSetting
        {
            Label = string.IsNullOrWhiteSpace(form.Label) ? "PromptPay หลักของร้าน" : form.Label.Trim(),
            AccountName = form.AccountName?.Trim(),
            PromptPayId = promptPayId,
            RawEmvPayload = rawEmv,
            OriginalImageUrl = imageUrl,
            IsActive = true,
            UploadedByUserId = userId > 0 ? userId : null,
            UpdatedAt = DateTime.UtcNow
        };

        db.QrSettings.Add(setting);
        await db.SaveChangesAsync();

        return Ok(new
        {
            setting.Id,
            setting.Label,
            setting.AccountName,
            setting.PromptPayId,
            HasRawEmvPayload = !string.IsNullOrEmpty(setting.RawEmvPayload),
            setting.OriginalImageUrl,
            setting.UpdatedAt,
            CanLockAmount = !string.IsNullOrEmpty(setting.RawEmvPayload) || !string.IsNullOrEmpty(setting.PromptPayId)
        });
    }

    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpPut("{id:int}/activate")]
    public async Task<IActionResult> Activate(int id)
    {
        var target = await db.QrSettings.FindAsync(id);
        if (target is null) return NotFound();

        var all = await db.QrSettings.Where(q => q.IsActive).ToListAsync();
        foreach (var q in all) q.IsActive = false;

        target.IsActive = true;
        target.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { message = "เปิดใช้งาน QR Code เรียบร้อย" });
    }

    /// <summary>
    /// Staff/Owner: Generate an amount-locked PromptPay QR payload for a specific THB amount.
    /// </summary>
    [Authorize(Roles = Roles.StaffOnly)]
    [HttpPost("generate-locked")]
    public async Task<IActionResult> GenerateLockedQr([FromBody] GenerateQrRequest req)
    {
        if (req.Amount <= 0)
            return BadRequest(new { message = "จำนวนเงินต้องมากกว่า 0 บาท" });

        var active = await db.QrSettings
            .Where(q => q.IsActive)
            .OrderByDescending(q => q.UpdatedAt)
            .FirstOrDefaultAsync();

        if (active is null)
            return NotFound(new { message = "ยังไม่ได้ตั้งค่า PromptPay QR Code กรุณาติดต่อเจ้าของร้าน" });

        string? lockedPayload = null;
        if (!string.IsNullOrWhiteSpace(active.RawEmvPayload) || !string.IsNullOrWhiteSpace(active.PromptPayId))
        {
            lockedPayload = promptPayService.GenerateAmountLockedPayload(active.RawEmvPayload, active.PromptPayId, req.Amount);
        }

        return Ok(new
        {
            amount = req.Amount,
            payload = lockedPayload,
            isAmountLocked = lockedPayload is not null,
            originalImageUrl = active.OriginalImageUrl,
            accountName = active.AccountName ?? active.Label,
            promptPayId = active.PromptPayId
        });
    }
}
