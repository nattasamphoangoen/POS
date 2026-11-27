using CoffeePos.Api.Data;
using CoffeePos.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CoffeePos.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReportsController(AppDbContext db) : ControllerBase
{
    /// <summary>
    /// Owner (superadmin) full financial overview & Manager (admin2) daily view.
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("overview")]
    public async Task<IActionResult> GetOverview()
    {
        var now = DateTime.Now;
        var todayStart = now.Date;
        var monthStart = new DateTime(now.Year, now.Month, 1);
        var yearStart = new DateTime(now.Year, 1, 1);
        var isOwner = User.IsInRole(Roles.SuperAdmin);

        var paidOrders = db.Orders.Where(o => o.Status == "Paid");

        var todayRevenue = await paidOrders.Where(o => o.CreatedAt >= todayStart).SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;
        var todayOrders = await paidOrders.Where(o => o.CreatedAt >= todayStart).CountAsync();

        var monthRevenue = isOwner
            ? await paidOrders.Where(o => o.CreatedAt >= monthStart).SumAsync(o => (decimal?)o.TotalAmount) ?? 0m
            : 0m;
        var monthOrders = isOwner
            ? await paidOrders.Where(o => o.CreatedAt >= monthStart).CountAsync()
            : 0;

        var yearRevenue = isOwner
            ? await paidOrders.Where(o => o.CreatedAt >= yearStart).SumAsync(o => (decimal?)o.TotalAmount) ?? 0m
            : 0m;
        var yearOrders = isOwner
            ? await paidOrders.Where(o => o.CreatedAt >= yearStart).CountAsync()
            : 0;

        var totalRevenue = isOwner
            ? await paidOrders.SumAsync(o => (decimal?)o.TotalAmount) ?? 0m
            : todayRevenue;
        var totalOrders = isOwner
            ? await paidOrders.CountAsync()
            : todayOrders;

        var totalItemsSold = isOwner
            ? await db.OrderItems.Where(i => i.Order!.Status == "Paid").SumAsync(i => (int?)i.Quantity) ?? 0
            : await db.OrderItems.Where(i => i.Order!.Status == "Paid" && i.Order.CreatedAt >= todayStart).SumAsync(i => (int?)i.Quantity) ?? 0;

        return Ok(new
        {
            isOwner,
            todayRevenue,
            todayOrders,
            monthRevenue,
            monthOrders,
            yearRevenue,
            yearOrders,
            totalRevenue,
            totalOrders,
            totalItemsSold,
            averageOrderValue = totalOrders > 0 ? Math.Round(totalRevenue / totalOrders, 2) : 0m
        });
    }

    /// <summary>
    /// Payment summary by payment method (Owner: full/date-filtered; Manager: today).
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("payments")]
    public async Task<IActionResult> GetPaymentSummary([FromQuery] DateTime? from, [FromQuery] DateTime? to)
    {
        var isOwner = User.IsInRole(Roles.SuperAdmin);
        var query = db.OrderPayments
            .Where(p => p.Order!.Status == "Paid");

        if (!isOwner)
        {
            var today = DateTime.Now.Date;
            query = query.Where(p => p.PaidAt >= today);
        }
        else
        {
            if (from.HasValue) query = query.Where(p => p.PaidAt >= from.Value.Date);
            if (to.HasValue) query = query.Where(p => p.PaidAt < to.Value.Date.AddDays(1));
        }

        var data = await query
            .GroupBy(p => new { p.PaymentMethodName, p.PaymentMethodType })
            .Select(g => new
            {
                MethodName = g.Key.PaymentMethodName,
                MethodType = g.Key.PaymentMethodType,
                TransactionCount = g.Count(),
                TotalAmount = g.Sum(x => x.Amount)
            })
            .OrderByDescending(x => x.TotalAmount)
            .ToListAsync();

        return Ok(data);
    }

    /// <summary>
    /// Products sold summary (Owner: full/date-filtered; Manager: today).
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("products-sold")]
    public async Task<IActionResult> GetProductsSold([FromQuery] DateTime? from, [FromQuery] DateTime? to)
    {
        var isOwner = User.IsInRole(Roles.SuperAdmin);
        var query = db.OrderItems
            .Where(i => i.Order!.Status == "Paid");

        if (!isOwner)
        {
            var today = DateTime.Now.Date;
            query = query.Where(i => i.Order!.CreatedAt >= today);
        }
        else
        {
            if (from.HasValue) query = query.Where(i => i.Order!.CreatedAt >= from.Value.Date);
            if (to.HasValue) query = query.Where(i => i.Order!.CreatedAt < to.Value.Date.AddDays(1));
        }

        var data = await query
            .GroupBy(i => new { i.ProductId, i.ProductName })
            .Select(g => new
            {
                g.Key.ProductId,
                g.Key.ProductName,
                QuantitySold = g.Sum(x => x.Quantity),
                TotalRevenue = g.Sum(x => x.LineTotal)
            })
            .OrderByDescending(x => x.QuantitySold)
            .ThenByDescending(x => x.TotalRevenue)
            .ToListAsync();

        return Ok(data);
    }

    /// <summary>
    /// Owner-only: Daily revenue summary (last N days or specified month).
    /// </summary>
    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpGet("revenue/daily")]
    public async Task<IActionResult> GetDailyRevenue([FromQuery] int days = 30)
    {
        var startDate = DateTime.Now.Date.AddDays(-Math.Clamp(days, 1, 365) + 1);
        var rows = await db.Orders
            .Where(o => o.Status == "Paid" && o.CreatedAt >= startDate)
            .GroupBy(o => o.CreatedAt.Date)
            .Select(g => new
            {
                Date = g.Key,
                OrderCount = g.Count(),
                Revenue = g.Sum(x => x.TotalAmount)
            })
            .OrderBy(x => x.Date)
            .ToListAsync();

        return Ok(rows.Select(r => new
        {
            Period = r.Date.ToString("yyyy-MM-dd"),
            Label = r.Date.ToString("dd/MM"),
            r.OrderCount,
            r.Revenue
        }));
    }

    /// <summary>
    /// Owner-only: Monthly revenue summary for a given year.
    /// </summary>
    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpGet("revenue/monthly")]
    public async Task<IActionResult> GetMonthlyRevenue([FromQuery] int? year)
    {
        var targetYear = year ?? DateTime.Now.Year;
        var rows = await db.Orders
            .Where(o => o.Status == "Paid" && o.CreatedAt.Year == targetYear)
            .GroupBy(o => o.CreatedAt.Month)
            .Select(g => new
            {
                Month = g.Key,
                OrderCount = g.Count(),
                Revenue = g.Sum(x => x.TotalAmount)
            })
            .ToListAsync();

        var thaiMonths = new[] { "", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค." };
        var result = Enumerable.Range(1, 12).Select(m =>
        {
            var match = rows.FirstOrDefault(r => r.Month == m);
            return new
            {
                Period = $"{targetYear}-{m:D2}",
                Label = $"{thaiMonths[m]} {targetYear}",
                OrderCount = match?.OrderCount ?? 0,
                Revenue = match?.Revenue ?? 0m
            };
        });

        return Ok(result);
    }

    /// <summary>
    /// Owner-only: Yearly revenue summary across all recorded years.
    /// </summary>
    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpGet("revenue/yearly")]
    public async Task<IActionResult> GetYearlyRevenue()
    {
        var rows = await db.Orders
            .Where(o => o.Status == "Paid")
            .GroupBy(o => o.CreatedAt.Year)
            .Select(g => new
            {
                Year = g.Key,
                OrderCount = g.Count(),
                Revenue = g.Sum(x => x.TotalAmount)
            })
            .OrderBy(x => x.Year)
            .ToListAsync();

        return Ok(rows.Select(r => new
        {
            Period = r.Year.ToString(),
            Label = $"ปี {r.Year}",
            r.OrderCount,
            r.Revenue
        }));
    }
}
