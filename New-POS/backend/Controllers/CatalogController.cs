using CoffeePos.Api.Data;
using CoffeePos.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CoffeePos.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CatalogController(AppDbContext db) : ControllerBase
{
    public record CategoryRequest(string Name, int DisplayOrder, bool IsActive = true);
    public record ProductRequest(int CategoryId, string Name, string? Description, decimal Price, string? ImageUrl, string? OptionsJson = null, bool IsAvailable = true);

    [Authorize]
    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories([FromQuery] bool includeInactive = false)
    {
        var query = db.Categories.AsQueryable();
        if (!includeInactive) query = query.Where(c => c.IsActive);
        var list = await query.OrderBy(c => c.DisplayOrder).ThenBy(c => c.Id)
            .Select(c => new { c.Id, c.Name, c.DisplayOrder, c.IsActive })
            .ToListAsync();
        return Ok(list);
    }

    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpPost("categories")]
    public async Task<IActionResult> CreateCategory([FromBody] CategoryRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "กรุณาระบุชื่อหมวดหมู่" });

        var cat = new Category { Name = req.Name.Trim(), DisplayOrder = req.DisplayOrder, IsActive = req.IsActive };
        db.Categories.Add(cat);
        await db.SaveChangesAsync();
        return Ok(cat);
    }

    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpPut("categories/{id:int}")]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] CategoryRequest req)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound();
        cat.Name = req.Name.Trim();
        cat.DisplayOrder = req.DisplayOrder;
        cat.IsActive = req.IsActive;
        await db.SaveChangesAsync();
        return Ok(cat);
    }

    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpDelete("categories/{id:int}")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound();

        var hasProducts = await db.Products.AnyAsync(p => p.CategoryId == id);
        if (hasProducts)
        {
            cat.IsActive = false;
            await db.SaveChangesAsync();
            return Ok(new { message = "หมวดหมู่นี้มีสินค้าอยู่ ระบบได้ปิดการแสดงผลแทนการลบ" });
        }

        db.Categories.Remove(cat);
        await db.SaveChangesAsync();
        return Ok(new { message = "ลบหมวดหมู่เรียบร้อย" });
    }

    [Authorize]
    [HttpGet("products")]
    public async Task<IActionResult> GetProducts([FromQuery] bool includeUnavailable = false)
    {
        var query = db.Products.Include(p => p.Category).AsQueryable();
        if (!includeUnavailable) query = query.Where(p => p.IsAvailable && (p.Category == null || p.Category.IsActive));

        var list = await query
            .OrderBy(p => p.Category!.DisplayOrder)
            .ThenBy(p => p.Name)
            .Select(p => new
            {
                p.Id,
                p.CategoryId,
                CategoryName = p.Category != null ? p.Category.Name : "",
                p.Name,
                p.Description,
                p.Price,
                p.ImageUrl,
                p.OptionsJson,
                p.IsAvailable
            })
            .ToListAsync();
        return Ok(list);
    }

    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpPost("products")]
    public async Task<IActionResult> CreateProduct([FromBody] ProductRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name) || req.Price < 0)
            return BadRequest(new { message = "ข้อมูลสินค้าไม่ถูกต้อง" });

        var prod = new Product
        {
            CategoryId = req.CategoryId,
            Name = req.Name.Trim(),
            Description = req.Description?.Trim(),
            Price = req.Price,
            ImageUrl = req.ImageUrl?.Trim(),
            OptionsJson = string.IsNullOrWhiteSpace(req.OptionsJson) ? null : req.OptionsJson,
            IsAvailable = req.IsAvailable
        };
        db.Products.Add(prod);
        await db.SaveChangesAsync();
        return Ok(prod);
    }

    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpPut("products/{id:int}")]
    public async Task<IActionResult> UpdateProduct(int id, [FromBody] ProductRequest req)
    {
        var prod = await db.Products.FindAsync(id);
        if (prod is null) return NotFound();

        prod.CategoryId = req.CategoryId;
        prod.Name = req.Name.Trim();
        prod.Description = req.Description?.Trim();
        prod.Price = req.Price;
        prod.ImageUrl = req.ImageUrl?.Trim();
        prod.OptionsJson = string.IsNullOrWhiteSpace(req.OptionsJson) ? null : req.OptionsJson;
        prod.IsAvailable = req.IsAvailable;
        await db.SaveChangesAsync();
        return Ok(prod);
    }

    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpDelete("products/{id:int}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var prod = await db.Products.FindAsync(id);
        if (prod is null) return NotFound();
        prod.IsAvailable = false;
        await db.SaveChangesAsync();
        return Ok(new { message = "ปิดการขายสินค้าเรียบร้อย" });
    }
}
