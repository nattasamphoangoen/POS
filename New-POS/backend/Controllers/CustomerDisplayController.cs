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
public class CustomerDisplayController(
    AppDbContext db,
    CustomerDisplayStateService stateService,
    PromptPayService promptPayService,
    IHubContext<CustomerDisplayHub> hubContext) : ControllerBase
{
    public class PushDisplayRequest
    {
        public string Mode { get; set; } = "cart"; // idle | cart | payment | paid
        public string? QueueNumber { get; set; }
        public string? OrderNumber { get; set; }
        public List<CustomerDisplayItemDto> Items { get; set; } = [];
        public decimal Subtotal { get; set; }
        public decimal Discount { get; set; }
        public decimal TotalAmount { get; set; }
        public decimal PaidAmount { get; set; }
        public decimal RemainingAmount { get; set; }
        public decimal? ChangeAmount { get; set; }
        public string? PaymentMethodName { get; set; }
        public string? PaymentMethodType { get; set; }
        public bool GeneratePromptPayQr { get; set; }
        public decimal? QrAmount { get; set; }
        public string? Message { get; set; }
    }

    /// <summary>
    /// Public/Counter monitor endpoint to read current display state immediately on load.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("state")]
    public IActionResult GetState() => Ok(stateService.GetCurrent());

    /// <summary>
    /// Staff-only: Push cart, amount-locked QR payment screen, paid confirmation, or idle screen to customer counter monitor.
    /// </summary>
    [Authorize(Roles = Roles.StaffOnly)]
    [HttpPost("push")]
    public async Task<IActionResult> PushState([FromBody] PushDisplayRequest req)
    {
        string? qrPayload = null;
        string? originalQrImageUrl = null;
        string? accountName = null;

        if (req.Mode == "payment" && req.GeneratePromptPayQr)
        {
            var amountToLock = req.QrAmount is > 0 ? req.QrAmount.Value : (req.RemainingAmount > 0 ? req.RemainingAmount : req.TotalAmount);
            var activeQr = await db.QrSettings
                .Where(q => q.IsActive)
                .OrderByDescending(q => q.UpdatedAt)
                .FirstOrDefaultAsync();

            if (activeQr is not null && amountToLock > 0)
            {
                accountName = activeQr.AccountName ?? activeQr.Label;
                originalQrImageUrl = activeQr.OriginalImageUrl;
                if (!string.IsNullOrWhiteSpace(activeQr.RawEmvPayload) || !string.IsNullOrWhiteSpace(activeQr.PromptPayId))
                {
                    qrPayload = promptPayService.GenerateAmountLockedPayload(activeQr.RawEmvPayload, activeQr.PromptPayId, amountToLock);
                }
            }
        }

        var queueNumber = req.QueueNumber;
        if (string.IsNullOrWhiteSpace(queueNumber) && req.Mode is "cart" or "payment")
        {
            var todayPrefix = $"COT-{DateTime.Now:yyyyMMdd}-";
            var todayCount = await db.Orders.CountAsync(o => o.OrderNumber.StartsWith(todayPrefix));
            queueNumber = $"Q{todayCount + 1:D3}";
        }

        var nextState = stateService.Update(new CustomerDisplayStateDto
        {
            Mode = req.Mode,
            QueueNumber = queueNumber,
            OrderNumber = req.OrderNumber,
            Items = req.Items,
            Subtotal = req.Subtotal,
            Discount = req.Discount,
            TotalAmount = req.TotalAmount,
            PaidAmount = req.PaidAmount,
            RemainingAmount = req.RemainingAmount,
            ChangeAmount = req.ChangeAmount,
            PaymentMethodName = req.PaymentMethodName,
            PaymentMethodType = req.PaymentMethodType,
            PromptPayPayload = qrPayload,
            OriginalQrImageUrl = originalQrImageUrl,
            AccountName = accountName,
            Message = req.Message
        });

        await hubContext.Clients.All.SendAsync("DisplayUpdated", nextState);
        return Ok(nextState);
    }

    [Authorize(Roles = Roles.StaffOnly)]
    [HttpPost("reset")]
    public async Task<IActionResult> Reset()
    {
        var state = stateService.Reset();
        await hubContext.Clients.All.SendAsync("DisplayUpdated", state);
        return Ok(state);
    }
}
