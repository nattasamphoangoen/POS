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
    private IQueryable<Order> ApplyOrderFilters(
        IQueryable<Order> query,
        DateTime? from,
        DateTime? to,
        int? categoryId,
        int? productId,
        int? paymentMethodId)
    {
        if (from.HasValue) query = query.Where(o => o.CreatedAt >= from.Value);
        if (to.HasValue) query = query.Where(o => o.CreatedAt < to.Value);
        if (categoryId.HasValue && categoryId.Value > 0)
            query = query.Where(o => o.Items.Any(i => i.Product != null && i.Product.CategoryId == categoryId.Value));
        if (productId.HasValue && productId.Value > 0)
            query = query.Where(o => o.Items.Any(i => i.ProductId == productId.Value));
        if (paymentMethodId.HasValue && paymentMethodId.Value > 0)
            query = query.Where(o => o.Payments.Any(p => p.PaymentMethodId == paymentMethodId.Value));
        return query;
    }

    private (DateTime PeriodStart, DateTime PeriodEndExclusive, DateTime PrevStart, DateTime PrevEndExclusive) ResolvePeriodRange(
        DateTime? from,
        DateTime? to,
        bool isOwner)
    {
        var now = DateTime.Now;
        if (!isOwner)
        {
            var todayStart = now.Date;
            var todayEnd = todayStart.AddDays(1);
            // Compare today vs same day last week
            return (todayStart, todayEnd, todayStart.AddDays(-7), todayEnd.AddDays(-7));
        }

        var start = (from ?? now.Date).Date;
        var endExclusive = (to ?? start).Date.AddDays(1);
        if (endExclusive <= start) endExclusive = start.AddDays(1);

        var spanDays = (endExclusive - start).TotalDays;
        if (spanDays <= 1.0)
        {
            // Single day: compare vs same day last week
            return (start, endExclusive, start.AddDays(-7), endExclusive.AddDays(-7));
        }

        var prevStart = start.AddDays(-spanDays);
        return (start, endExclusive, prevStart, start);
    }

    private static decimal? CalcChangePercent(decimal current, decimal previous)
    {
        if (previous <= 0) return current > 0 ? 100m : 0m;
        return Math.Round(((current - previous) / previous) * 100m, 1);
    }

    /// <summary>
    /// Full overview KPIs (fixed Today/Month/Year/All-Time + filtered period KPIs + comparison vs previous period).
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("overview")]
    public async Task<IActionResult> GetOverview(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int? categoryId,
        [FromQuery] int? productId,
        [FromQuery] int? paymentMethodId)
    {
        var now = DateTime.Now;
        var todayStart = now.Date;
        var todayEnd = todayStart.AddDays(1);
        var lastWeekSameDayStart = todayStart.AddDays(-7);
        var lastWeekSameDayEnd = todayEnd.AddDays(-7);
        var monthStart = new DateTime(now.Year, now.Month, 1);
        var yearStart = new DateTime(now.Year, 1, 1);
        var isOwner = User.IsInRole(Roles.SuperAdmin);

        var paidAll = db.Orders.Where(o => o.Status == "Paid");

        var todayRevenue = await paidAll.Where(o => o.CreatedAt >= todayStart && o.CreatedAt < todayEnd).SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;
        var todayOrders = await paidAll.Where(o => o.CreatedAt >= todayStart && o.CreatedAt < todayEnd).CountAsync();
        var lastWeekSameDayRevenue = await paidAll.Where(o => o.CreatedAt >= lastWeekSameDayStart && o.CreatedAt < lastWeekSameDayEnd).SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;

        var monthRevenue = isOwner ? await paidAll.Where(o => o.CreatedAt >= monthStart).SumAsync(o => (decimal?)o.TotalAmount) ?? 0m : 0m;
        var monthOrders = isOwner ? await paidAll.Where(o => o.CreatedAt >= monthStart).CountAsync() : 0;

        var yearRevenue = isOwner ? await paidAll.Where(o => o.CreatedAt >= yearStart).SumAsync(o => (decimal?)o.TotalAmount) ?? 0m : 0m;
        var yearOrders = isOwner ? await paidAll.Where(o => o.CreatedAt >= yearStart).CountAsync() : 0;

        var totalRevenue = isOwner ? await paidAll.SumAsync(o => (decimal?)o.TotalAmount) ?? 0m : todayRevenue;
        var totalOrders = isOwner ? await paidAll.CountAsync() : todayOrders;

        // Filtered Period KPIs
        var (pStart, pEnd, prevStart, prevEnd) = ResolvePeriodRange(from, to, isOwner);

        var periodPaidQuery = ApplyOrderFilters(paidAll, pStart, pEnd, categoryId, productId, paymentMethodId);
        var prevPaidQuery = ApplyOrderFilters(paidAll, prevStart, prevEnd, categoryId, productId, paymentMethodId);
        var periodCancelledQuery = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Cancelled"), pStart, pEnd, categoryId, productId, paymentMethodId);

        var periodRevenue = await periodPaidQuery.SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;
        var periodOrders = await periodPaidQuery.CountAsync();
        var periodDiscount = await periodPaidQuery.SumAsync(o => (decimal?)o.Discount) ?? 0m;

        var periodItemsQuery = db.OrderItems
            .Where(i => i.Order != null && i.Order.Status == "Paid" && i.Order.CreatedAt >= pStart && i.Order.CreatedAt < pEnd);
        if (categoryId.HasValue && categoryId.Value > 0)
            periodItemsQuery = periodItemsQuery.Where(i => i.Product != null && i.Product.CategoryId == categoryId.Value);
        if (productId.HasValue && productId.Value > 0)
            periodItemsQuery = periodItemsQuery.Where(i => i.ProductId == productId.Value);
        if (paymentMethodId.HasValue && paymentMethodId.Value > 0)
            periodItemsQuery = periodItemsQuery.Where(i => i.Order!.Payments.Any(p => p.PaymentMethodId == paymentMethodId.Value));

        var periodItemsSold = await periodItemsQuery.SumAsync(i => (int?)i.Quantity) ?? 0;

        var prevPeriodRevenue = await prevPaidQuery.SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;
        var prevPeriodOrders = await prevPaidQuery.CountAsync();

        var cancelledOrdersCount = await periodCancelledQuery.CountAsync();
        var cancelledAmount = await periodCancelledQuery.SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;

        var totalItemsSold = isOwner
            ? await db.OrderItems.Where(i => i.Order!.Status == "Paid").SumAsync(i => (int?)i.Quantity) ?? 0
            : periodItemsSold;

        return Ok(new
        {
            isOwner,
            todayRevenue,
            todayOrders,
            todayVsLastWeekPercent = CalcChangePercent(todayRevenue, lastWeekSameDayRevenue),
            monthRevenue,
            monthOrders,
            yearRevenue,
            yearOrders,
            totalRevenue,
            totalOrders,
            totalItemsSold,
            averageOrderValue = totalOrders > 0 ? Math.Round(totalRevenue / totalOrders, 2) : 0m,
            // Filtered Period
            periodStart = pStart.ToString("yyyy-MM-dd"),
            periodEnd = pEnd.AddDays(-1).ToString("yyyy-MM-dd"),
            periodRevenue,
            periodOrders,
            periodItemsSold,
            periodAverageOrderValue = periodOrders > 0 ? Math.Round(periodRevenue / periodOrders, 2) : 0m,
            periodDiscount,
            previousPeriodRevenue = prevPeriodRevenue,
            revenueChangePercent = CalcChangePercent(periodRevenue, prevPeriodRevenue),
            previousPeriodOrders = prevPeriodOrders,
            ordersChangePercent = CalcChangePercent(periodOrders, prevPeriodOrders),
            cancelledOrdersCount,
            cancelledAmount
        });
    }

    /// <summary>
    /// Payment summary by payment method + cancelled orders summary.
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("payments")]
    public async Task<IActionResult> GetPaymentSummary(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int? categoryId,
        [FromQuery] int? productId,
        [FromQuery] int? paymentMethodId)
    {
        var isOwner = User.IsInRole(Roles.SuperAdmin);
        var (pStart, pEnd, _, _) = ResolvePeriodRange(from, to, isOwner);

        var query = db.OrderPayments
            .Where(p => p.Order != null && p.Order.Status == "Paid" && p.Order.CreatedAt >= pStart && p.Order.CreatedAt < pEnd);

        if (categoryId.HasValue && categoryId.Value > 0)
            query = query.Where(p => p.Order!.Items.Any(i => i.Product != null && i.Product.CategoryId == categoryId.Value));
        if (productId.HasValue && productId.Value > 0)
            query = query.Where(p => p.Order!.Items.Any(i => i.ProductId == productId.Value));
        if (paymentMethodId.HasValue && paymentMethodId.Value > 0)
            query = query.Where(p => p.PaymentMethodId == paymentMethodId.Value);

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
    /// Top-selling & popular products with quantity, order count, total revenue, and popular options.
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("products-sold")]
    public async Task<IActionResult> GetProductsSold(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int? categoryId,
        [FromQuery] int? productId,
        [FromQuery] int? paymentMethodId)
    {
        var isOwner = User.IsInRole(Roles.SuperAdmin);
        var (pStart, pEnd, _, _) = ResolvePeriodRange(from, to, isOwner);

        var query = db.OrderItems
            .Include(i => i.Product)
            .ThenInclude(p => p!.Category)
            .Where(i => i.Order != null && i.Order.Status == "Paid" && i.Order.CreatedAt >= pStart && i.Order.CreatedAt < pEnd);

        if (categoryId.HasValue && categoryId.Value > 0)
            query = query.Where(i => i.Product != null && i.Product.CategoryId == categoryId.Value);
        if (productId.HasValue && productId.Value > 0)
            query = query.Where(i => i.ProductId == productId.Value);
        if (paymentMethodId.HasValue && paymentMethodId.Value > 0)
            query = query.Where(i => i.Order!.Payments.Any(p => p.PaymentMethodId == paymentMethodId.Value));

        var rawItems = await query
            .Select(i => new
            {
                i.ProductId,
                i.ProductName,
                CategoryName = i.Product != null && i.Product.Category != null ? i.Product.Category.Name : "",
                i.OrderId,
                i.Quantity,
                i.LineTotal,
                i.SweetLevel,
                i.IceLevel,
                i.Note
            })
            .ToListAsync();

        var grouped = rawItems
            .GroupBy(i => new { i.ProductId, i.ProductName, i.CategoryName })
            .Select(g =>
            {
                var optionCounts = g
                    .Select(x => string.Join(" / ", new[] { x.IceLevel, x.SweetLevel, x.Note }.Where(s => !string.IsNullOrWhiteSpace(s))))
                    .Where(opt => !string.IsNullOrWhiteSpace(opt))
                    .GroupBy(opt => opt)
                    .OrderByDescending(og => og.Count())
                    .Take(2)
                    .Select(og => $"{og.Key} ({og.Count()})")
                    .ToList();

                return new
                {
                    g.Key.ProductId,
                    g.Key.ProductName,
                    g.Key.CategoryName,
                    QuantitySold = g.Sum(x => x.Quantity),
                    OrderCount = g.Select(x => x.OrderId).Distinct().Count(),
                    TotalRevenue = g.Sum(x => x.LineTotal),
                    TopOptions = optionCounts
                };
            })
            .OrderByDescending(x => x.QuantitySold)
            .ThenByDescending(x => x.TotalRevenue)
            .ToList();

        return Ok(grouped);
    }

    /// <summary>
    /// Hourly revenue & order count (Peak Hours) for the selected period.
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("revenue/hourly")]
    public async Task<IActionResult> GetHourlyRevenue(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int? categoryId,
        [FromQuery] int? productId,
        [FromQuery] int? paymentMethodId)
    {
        var isOwner = User.IsInRole(Roles.SuperAdmin);
        var (pStart, pEnd, prevStart, prevEnd) = ResolvePeriodRange(from, to, isOwner);

        var curQuery = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Paid"), pStart, pEnd, categoryId, productId, paymentMethodId);
        var prevQuery = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Paid"), prevStart, prevEnd, categoryId, productId, paymentMethodId);

        var curRows = await curQuery
            .GroupBy(o => o.CreatedAt.Hour)
            .Select(g => new { Hour = g.Key, OrderCount = g.Count(), Revenue = g.Sum(x => x.TotalAmount) })
            .ToListAsync();

        var prevRows = await prevQuery
            .GroupBy(o => o.CreatedAt.Hour)
            .Select(g => new { Hour = g.Key, OrderCount = g.Count(), Revenue = g.Sum(x => x.TotalAmount) })
            .ToListAsync();

        // Show coffee shop hours 06:00 - 22:00 (plus any hours with actual orders outside that range)
        var activeHours = curRows.Select(r => r.Hour).Concat(prevRows.Select(r => r.Hour)).ToHashSet();
        var minH = Math.Min(6, activeHours.Count > 0 ? activeHours.Min() : 6);
        var maxH = Math.Max(22, activeHours.Count > 0 ? activeHours.Max() : 22);

        var result = Enumerable.Range(minH, maxH - minH + 1).Select(h =>
        {
            var cur = curRows.FirstOrDefault(r => r.Hour == h);
            var prev = prevRows.FirstOrDefault(r => r.Hour == h);
            return new
            {
                Period = $"{h:D2}",
                Label = $"{h:D2}:00",
                Hour = h,
                OrderCount = cur?.OrderCount ?? 0,
                Revenue = cur?.Revenue ?? 0m,
                PreviousRevenue = prev?.Revenue ?? 0m,
                PreviousOrderCount = prev?.OrderCount ?? 0
            };
        });

        return Ok(result);
    }

    /// <summary>
    /// Daily revenue summary with previous-period comparison.
    /// </summary>
    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpGet("revenue/daily")]
    public async Task<IActionResult> GetDailyRevenue(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int days = 30,
        [FromQuery] int? categoryId = null,
        [FromQuery] int? productId = null,
        [FromQuery] int? paymentMethodId = null)
    {
        var startDate = from.HasValue ? from.Value.Date : DateTime.Now.Date.AddDays(-Math.Clamp(days, 1, 365) + 1);
        var endExclusive = to.HasValue ? to.Value.Date.AddDays(1) : DateTime.Now.Date.AddDays(1);
        if (endExclusive <= startDate) endExclusive = startDate.AddDays(1);

        var totalDays = Math.Clamp((int)(endExclusive - startDate).TotalDays, 1, 366);
        var prevStart = startDate.AddDays(-totalDays);

        var curQuery = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Paid"), startDate, endExclusive, categoryId, productId, paymentMethodId);
        var prevQuery = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Paid"), prevStart, startDate, categoryId, productId, paymentMethodId);

        var curRows = await curQuery
            .GroupBy(o => o.CreatedAt.Date)
            .Select(g => new { Date = g.Key, OrderCount = g.Count(), Revenue = g.Sum(x => x.TotalAmount) })
            .ToListAsync();

        var prevRows = await prevQuery
            .GroupBy(o => o.CreatedAt.Date)
            .Select(g => new { Date = g.Key, OrderCount = g.Count(), Revenue = g.Sum(x => x.TotalAmount) })
            .ToListAsync();

        var result = Enumerable.Range(0, totalDays).Select(offset =>
        {
            var d = startDate.AddDays(offset);
            var prevD = prevStart.AddDays(offset);
            var cur = curRows.FirstOrDefault(r => r.Date == d);
            var prev = prevRows.FirstOrDefault(r => r.Date == prevD);
            return new
            {
                Period = d.ToString("yyyy-MM-dd"),
                Label = d.ToString("dd/MM"),
                OrderCount = cur?.OrderCount ?? 0,
                Revenue = cur?.Revenue ?? 0m,
                PreviousRevenue = prev?.Revenue ?? 0m,
                PreviousOrderCount = prev?.OrderCount ?? 0
            };
        });

        return Ok(result);
    }

    /// <summary>
    /// Monthly revenue summary for a given year (with previous year comparison).
    /// </summary>
    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpGet("revenue/monthly")]
    public async Task<IActionResult> GetMonthlyRevenue(
        [FromQuery] int? year,
        [FromQuery] int? categoryId = null,
        [FromQuery] int? productId = null,
        [FromQuery] int? paymentMethodId = null)
    {
        var targetYear = year ?? DateTime.Now.Year;
        var yStart = new DateTime(targetYear, 1, 1);
        var yEnd = new DateTime(targetYear + 1, 1, 1);
        var prevStart = new DateTime(targetYear - 1, 1, 1);

        var curQuery = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Paid"), yStart, yEnd, categoryId, productId, paymentMethodId);
        var prevQuery = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Paid"), prevStart, yStart, categoryId, productId, paymentMethodId);

        var curRows = await curQuery
            .GroupBy(o => o.CreatedAt.Month)
            .Select(g => new { Month = g.Key, OrderCount = g.Count(), Revenue = g.Sum(x => x.TotalAmount) })
            .ToListAsync();

        var prevRows = await prevQuery
            .GroupBy(o => o.CreatedAt.Month)
            .Select(g => new { Month = g.Key, OrderCount = g.Count(), Revenue = g.Sum(x => x.TotalAmount) })
            .ToListAsync();

        var thaiMonths = new[] { "", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค." };
        var result = Enumerable.Range(1, 12).Select(m =>
        {
            var cur = curRows.FirstOrDefault(r => r.Month == m);
            var prev = prevRows.FirstOrDefault(r => r.Month == m);
            return new
            {
                Period = $"{targetYear}-{m:D2}",
                Label = $"{thaiMonths[m]} {targetYear}",
                OrderCount = cur?.OrderCount ?? 0,
                Revenue = cur?.Revenue ?? 0m,
                PreviousRevenue = prev?.Revenue ?? 0m,
                PreviousOrderCount = prev?.OrderCount ?? 0
            };
        });

        return Ok(result);
    }

    /// <summary>
    /// Yearly revenue summary across all recorded years.
    /// </summary>
    [Authorize(Roles = Roles.SuperAdmin)]
    [HttpGet("revenue/yearly")]
    public async Task<IActionResult> GetYearlyRevenue(
        [FromQuery] int? categoryId = null,
        [FromQuery] int? productId = null,
        [FromQuery] int? paymentMethodId = null)
    {
        var query = ApplyOrderFilters(db.Orders.Where(o => o.Status == "Paid"), null, null, categoryId, productId, paymentMethodId);
        var rows = await query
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
            r.Revenue,
            PreviousRevenue = 0m,
            PreviousOrderCount = 0
        }));
    }

    /// <summary>
    /// Drill-down orders for a specific date/range/hour clicked from the chart or summary.
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpGet("orders-drilldown")]
    public async Task<IActionResult> GetOrdersDrilldown(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int? hour,
        [FromQuery] int? categoryId,
        [FromQuery] int? productId,
        [FromQuery] int? paymentMethodId)
    {
        var isOwner = User.IsInRole(Roles.SuperAdmin);
        var (pStart, pEnd, _, _) = ResolvePeriodRange(from, to, isOwner);

        var query = ApplyOrderFilters(
            db.Orders.Include(o => o.StaffUser).Include(o => o.Items).Include(o => o.Payments),
            pStart,
            pEnd,
            categoryId,
            productId,
            paymentMethodId);

        if (hour.HasValue && hour.Value >= 0 && hour.Value <= 23)
            query = query.Where(o => o.CreatedAt.Hour == hour.Value);

        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Take(200)
            .Select(o => new
            {
                o.Id,
                o.OrderNumber,
                StaffName = o.StaffUser != null ? o.StaffUser.FullName : "",
                o.Subtotal,
                o.Discount,
                o.TotalAmount,
                o.Status,
                o.Note,
                o.CreatedAt,
                o.PaidAt,
                Items = o.Items.Select(i => new
                {
                    i.ProductName,
                    i.Quantity,
                    i.UnitPrice,
                    i.LineTotal,
                    i.SweetLevel,
                    i.IceLevel,
                    i.Note
                }),
                Payments = o.Payments.Select(p => new
                {
                    p.PaymentMethodName,
                    p.PaymentMethodType,
                    p.Amount,
                    p.ChangeAmount
                })
            })
            .ToListAsync();

        return Ok(orders);
    }
}
