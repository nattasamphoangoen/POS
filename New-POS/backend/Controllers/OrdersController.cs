using System.Security.Claims;
using CoffeePos.Api.Data;
using CoffeePos.Api.Hubs;
using CoffeePos.Api.Models;
using CoffeePos.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace CoffeePos.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OrdersController(
    AppDbContext db,
    PromptPayService promptPayService,
    CustomerDisplayStateService displayStateService,
    IHubContext<CustomerDisplayHub> hubContext) : ControllerBase
{
    public record CreateOrderItemDto(int ProductId, int Quantity, string? SweetLevel, string? IceLevel, string? Note, decimal ExtraPrice = 0);
    public record CreateOrderPaymentDto(int PaymentMethodId, decimal Amount, decimal? TenderedAmount, string? ReferenceNo);
    public record CheckoutOrderRequest(
        List<CreateOrderItemDto> Items,
        List<CreateOrderPaymentDto> Payments,
        decimal Discount = 0,
        int? CustomerUserId = null,
        string? Note = null);

    /// <summary>
    /// Staff-only: Complete a POS order with one or multiple (split) payment methods.
    /// </summary>
    [Authorize(Roles = Roles.StaffOnly)]
    [HttpPost("checkout")]
    public async Task<IActionResult> Checkout([FromBody] CheckoutOrderRequest req)
    {
        if (req.Items is null || req.Items.Count == 0)
            return BadRequest(new { message = "กรุณาเลือกสินค้าอย่างน้อย 1 รายการ" });

        if (req.Payments is null || req.Payments.Count == 0)
            return BadRequest(new { message = "กรุณาเลือกช่องทางการชำระเงินอย่างน้อย 1 ช่องทาง" });

        var staffIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(staffIdStr, out var staffUserId))
            return Unauthorized();

        var productIds = req.Items.Select(i => i.ProductId).Distinct().ToList();
        var products = await db.Products.Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id);

        var methodIds = req.Payments.Select(p => p.PaymentMethodId).Distinct().ToList();
        var methods = await db.PaymentMethods.Where(m => methodIds.Contains(m.Id)).ToDictionaryAsync(m => m.Id);

        var orderItems = new List<OrderItem>();
        decimal subtotal = 0;

        foreach (var itemReq in req.Items)
        {
            if (itemReq.Quantity <= 0)
                return BadRequest(new { message = "จำนวนสินค้าต้องมากกว่า 0" });

            if (!products.TryGetValue(itemReq.ProductId, out var prod))
                return BadRequest(new { message = $"ไม่พบสินค้า ID {itemReq.ProductId}" });

            var extraPrice = Math.Max(0, itemReq.ExtraPrice);
            var unitPrice = prod.Price + extraPrice;
            var lineTotal = unitPrice * itemReq.Quantity;
            subtotal += lineTotal;

            orderItems.Add(new OrderItem
            {
                ProductId = prod.Id,
                ProductName = prod.Name,
                UnitPrice = unitPrice,
                Quantity = itemReq.Quantity,
                SweetLevel = itemReq.SweetLevel,
                IceLevel = itemReq.IceLevel,
                Note = itemReq.Note,
                LineTotal = lineTotal
            });
        }

        var discount = Math.Max(0, req.Discount);
        var totalAmount = Math.Max(0, subtotal - discount);

        var totalPaid = req.Payments.Sum(p => p.Amount);
        if (totalPaid < totalAmount)
            return BadRequest(new { message = $"ยอดชำระ ({totalPaid:N2} บาท) น้อยกว่ายอดสุทธิ ({totalAmount:N2} บาท)" });

        var activeQr = await db.QrSettings
            .Where(q => q.IsActive)
            .OrderByDescending(q => q.UpdatedAt)
            .FirstOrDefaultAsync();

        var now = DateTime.Now;
        var todayPrefix = $"COT-{now:yyyyMMdd}-";
        var todayCount = await db.Orders.CountAsync(o => o.OrderNumber.StartsWith(todayPrefix));
        var orderNumber = $"{todayPrefix}{todayCount + 1:D4}";
        var queueNumber = $"Q{todayCount + 1:D3}";
        var staffUser = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == staffUserId);

        var order = new Order
        {
            OrderNumber = orderNumber,
            StaffUserId = staffUserId,
            CustomerUserId = req.CustomerUserId,
            Subtotal = subtotal,
            Discount = discount,
            TotalAmount = totalAmount,
            Status = "Paid",
            Note = req.Note?.Trim(),
            CreatedAt = now,
            PaidAt = now,
            Items = orderItems
        };

        decimal totalChange = 0;
        foreach (var payReq in req.Payments)
        {
            if (payReq.Amount <= 0) continue;
            if (!methods.TryGetValue(payReq.PaymentMethodId, out var method))
                return BadRequest(new { message = $"ไม่พบรูปแบบการชำระเงิน ID {payReq.PaymentMethodId}" });

            decimal? change = 0;
            decimal? tendered = payReq.TenderedAmount ?? payReq.Amount;
            if (method.Type == "cash" && tendered > payReq.Amount)
            {
                change = tendered - payReq.Amount;
                totalChange += change.Value;
            }

            string? qrPayload = null;
            if (method.Type == "promptpay" && activeQr is not null &&
                (!string.IsNullOrWhiteSpace(activeQr.RawEmvPayload) || !string.IsNullOrWhiteSpace(activeQr.PromptPayId)))
            {
                qrPayload = promptPayService.GenerateAmountLockedPayload(activeQr.RawEmvPayload, activeQr.PromptPayId, payReq.Amount);
            }

            order.Payments.Add(new OrderPayment
            {
                PaymentMethodId = method.Id,
                PaymentMethodName = method.Name,
                PaymentMethodType = method.Type,
                Amount = payReq.Amount,
                TenderedAmount = tendered,
                ChangeAmount = change,
                ReferenceNo = payReq.ReferenceNo?.Trim(),
                PromptPayPayload = qrPayload,
                PaidAt = now
            });
        }

        db.Orders.Add(order);
        await db.SaveChangesAsync();

        // Push "paid" thank-you screen to Customer Counter Monitor
        var displayState = displayStateService.Update(new CustomerDisplayStateDto
        {
            Mode = "paid",
            QueueNumber = queueNumber,
            OrderNumber = order.OrderNumber,
            Items = order.Items.Select(i => new CustomerDisplayItemDto
            {
                ProductName = i.ProductName,
                Quantity = i.Quantity,
                UnitPrice = i.UnitPrice,
                LineTotal = i.LineTotal,
                SweetLevel = i.SweetLevel,
                IceLevel = i.IceLevel,
                Note = i.Note
            }).ToList(),
            Subtotal = order.Subtotal,
            Discount = order.Discount,
            TotalAmount = order.TotalAmount,
            PaidAmount = totalPaid,
            RemainingAmount = 0,
            ChangeAmount = totalChange,
            PaymentMethodName = string.Join(" + ", order.Payments.Select(p => p.PaymentMethodName)),
            Message = "ชำระเงินสำเร็จ ขอบคุณที่ใช้บริการ!"
        });
        await hubContext.Clients.All.SendAsync("DisplayUpdated", displayState);

        return Ok(new
        {
            order.Id,
            QueueNumber = queueNumber,
            order.OrderNumber,
            StaffName = staffUser?.FullName ?? "",
            order.Note,
            order.Subtotal,
            order.Discount,
            order.TotalAmount,
            order.Status,
            order.CreatedAt,
            order.PaidAt,
            TotalChange = totalChange,
            Items = order.Items.Select(i => new
            {
                i.ProductName,
                i.UnitPrice,
                i.Quantity,
                i.SweetLevel,
                i.IceLevel,
                i.Note,
                i.LineTotal
            }),
            Payments = order.Payments.Select(p => new
            {
                p.PaymentMethodName,
                p.PaymentMethodType,
                p.Amount,
                p.TenderedAmount,
                p.ChangeAmount,
                p.ReferenceNo
            })
        });
    }

    [Authorize(Roles = Roles.StaffOnly)]
    [HttpGet("next-queue")]
    public async Task<IActionResult> GetNextQueue()
    {
        var todayPrefix = $"COT-{DateTime.Now:yyyyMMdd}-";
        var todayCount = await db.Orders.CountAsync(o => o.OrderNumber.StartsWith(todayPrefix));
        return Ok(new { queueNumber = $"Q{todayCount + 1:D3}" });
    }

    /// <summary>
    /// Staff: View recent orders.
    /// </summary>
    [Authorize(Roles = Roles.StaffOnly)]
    [HttpGet]
    public async Task<IActionResult> GetRecent([FromQuery] int take = 50)
    {
        var orders = await db.Orders
            .Include(o => o.StaffUser)
            .Include(o => o.Items)
            .Include(o => o.Payments)
            .OrderByDescending(o => o.CreatedAt)
            .Take(Math.Clamp(take, 1, 200))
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
                Items = o.Items.Select(i => new { i.ProductName, i.Quantity, i.UnitPrice, i.LineTotal, i.SweetLevel, i.IceLevel }),
                Payments = o.Payments.Select(p => new { p.PaymentMethodName, p.PaymentMethodType, p.Amount, p.ChangeAmount })
            })
            .ToListAsync();

        return Ok(orders);
    }

    /// <summary>
    /// Manager / Owner: Cancel (void) an order.
    /// </summary>
    [Authorize(Roles = Roles.ManagerAndAbove)]
    [HttpPut("{id:int}/cancel")]
    public async Task<IActionResult> CancelOrder(int id)
    {
        var order = await db.Orders.FindAsync(id);
        if (order is null) return NotFound();
        order.Status = "Cancelled";
        await db.SaveChangesAsync();
        return Ok(new { message = "ยกเลิกออเดอร์เรียบร้อย" });
    }

    /// <summary>
    /// Customer (user): View their own orders.
    /// </summary>
    [Authorize]
    [HttpGet("my")]
    public async Task<IActionResult> GetMyOrders()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(idStr, out var userId)) return Unauthorized();

        var orders = await db.Orders
            .Include(o => o.Items)
            .Include(o => o.Payments)
            .Where(o => o.CustomerUserId == userId)
            .OrderByDescending(o => o.CreatedAt)
            .Take(50)
            .Select(o => new
            {
                o.Id,
                o.OrderNumber,
                o.TotalAmount,
                o.Status,
                o.CreatedAt,
                Items = o.Items.Select(i => new { i.ProductName, i.Quantity, i.LineTotal }),
                Payments = o.Payments.Select(p => new { p.PaymentMethodName, p.Amount })
            })
            .ToListAsync();

        return Ok(orders);
    }
}
