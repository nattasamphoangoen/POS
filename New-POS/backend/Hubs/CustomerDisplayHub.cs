using Microsoft.AspNetCore.SignalR;

namespace CoffeePos.Api.Hubs;

public class CustomerDisplayItemDto
{
    public string ProductName { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal LineTotal { get; set; }
    public string? SweetLevel { get; set; }
    public string? IceLevel { get; set; }
    public string? Note { get; set; }
    public string? Options { get; set; }
}

public class CustomerDisplayStateDto
{
    /// <summary>idle | cart | payment | paid</summary>
    public string Mode { get; set; } = "idle";
    public string? QueueNumber { get; set; }
    public string? OrderNumber { get; set; }
    public List<CustomerDisplayItemDto> Items { get; set; } = [];
    public decimal Subtotal { get; set; }
    public decimal Discount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AmountToPay { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RemainingAmount { get; set; }
    public decimal? ChangeAmount { get; set; }
    public string? PaymentMethodName { get; set; }
    public string? PaymentMethodType { get; set; }
    public string? PromptPayPayload { get; set; }
    public string? OriginalQrImageUrl { get; set; }
    public string? FallbackQrImageUrl { get; set; }
    public string? AccountName { get; set; }
    public string? PromptPayId { get; set; }
    public string? Message { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class CustomerDisplayStateService
{
    private readonly object _lock = new();
    private CustomerDisplayStateDto _current = new()
    {
        Mode = "idle",
        Message = "ยินดีต้อนรับสู่ร้านกาแฟ coT Coffee",
        UpdatedAt = DateTime.UtcNow
    };

    public CustomerDisplayStateDto GetCurrent()
    {
        lock (_lock)
        {
            return _current;
        }
    }

    public CustomerDisplayStateDto GetState() => GetCurrent();

    public CustomerDisplayStateDto Update(CustomerDisplayStateDto state)
    {
        lock (_lock)
        {
            state.UpdatedAt = DateTime.UtcNow;
            _current = state;
            return _current;
        }
    }

    public CustomerDisplayStateDto SetState(CustomerDisplayStateDto state) => Update(state);

    public CustomerDisplayStateDto Reset()
    {
        return Update(new CustomerDisplayStateDto
        {
            Mode = "idle",
            Message = "ยินดีต้อนรับสู่ร้านกาแฟ coT Coffee"
        });
    }
}

public class CustomerDisplayHub(CustomerDisplayStateService stateService) : Hub
{
    public override async Task OnConnectedAsync()
    {
        await Clients.Caller.SendAsync("DisplayUpdated", stateService.GetCurrent());
        await base.OnConnectedAsync();
    }
}
