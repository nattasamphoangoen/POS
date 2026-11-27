using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CoffeePos.Api.Models;

public static class RoleNames
{
    public const string SuperAdmin = "superadmin"; // เจ้าของร้าน
    public const string Admin2 = "admin2";         // ผู้จัดการร้าน
    public const string Admin1 = "admin1";         // พนักงานร้าน
    public const string User = "user";             // ลูกค้า

    public const string StaffRoles = "superadmin,admin2,admin1";
    public const string ManagerRoles = "superadmin,admin2";
}

public static class Roles
{
    public const string SuperAdmin = "superadmin"; // เจ้าของร้าน
    public const string Admin2 = "admin2";         // ผู้จัดการร้าน
    public const string Admin1 = "admin1";         // พนักงานร้าน
    public const string User = "user";             // ลูกค้า

    public const string StaffOnly = "superadmin,admin2,admin1";
    public const string ManagerAndAbove = "superadmin,admin2";
}

public class User
{
    public int Id { get; set; }
    [MaxLength(64)]
    public string Username { get; set; } = string.Empty;
    [MaxLength(256)]
    public string PasswordHash { get; set; } = string.Empty;
    [MaxLength(120)]
    public string FullName { get; set; } = string.Empty;
    [MaxLength(32)]
    public string Role { get; set; } = Roles.User;
    [MaxLength(32)]
    public string? Phone { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Category
{
    public int Id { get; set; }
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public List<Product> Products { get; set; } = [];
}

public class Product
{
    public int Id { get; set; }
    public int CategoryId { get; set; }
    public Category? Category { get; set; }
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;
    [MaxLength(500)]
    public string? Description { get; set; }
    [Column(TypeName = "decimal(18,2)")]
    public decimal Price { get; set; }
    [MaxLength(500)]
    public string? ImageUrl { get; set; }
    public string? OptionsJson { get; set; }
    public bool IsAvailable { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class PaymentMethod
{
    public int Id { get; set; }
    [MaxLength(50)]
    public string Code { get; set; } = string.Empty;
    [MaxLength(120)]
    public string Name { get; set; } = string.Empty;
    [MaxLength(32)]
    public string Type { get; set; } = "other"; // cash | promptpay | card | ewallet | transfer | other
    [MaxLength(250)]
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public int DisplayOrder { get; set; }
}

public class QrSetting
{
    public int Id { get; set; }
    [MaxLength(120)]
    public string Label { get; set; } = "PromptPay หลักของร้าน";
    [MaxLength(120)]
    public string? AccountName { get; set; }
    [MaxLength(32)]
    public string? PromptPayId { get; set; }
    [MaxLength(1000)]
    public string? RawEmvPayload { get; set; }
    [MaxLength(500)]
    public string? OriginalImageUrl { get; set; }
    public bool IsActive { get; set; } = true;
    public int? UploadedByUserId { get; set; }
    public User? UploadedByUser { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class Order
{
    public int Id { get; set; }
    [MaxLength(32)]
    public string OrderNumber { get; set; } = string.Empty;
    public int StaffUserId { get; set; }
    public User? StaffUser { get; set; }
    public int? CustomerUserId { get; set; }
    public User? CustomerUser { get; set; }
    [Column(TypeName = "decimal(18,2)")]
    public decimal Subtotal { get; set; }
    [Column(TypeName = "decimal(18,2)")]
    public decimal Discount { get; set; }
    [Column(TypeName = "decimal(18,2)")]
    public decimal TotalAmount { get; set; }
    [MaxLength(24)]
    public string Status { get; set; } = "Pending"; // Pending | Paid | Cancelled
    [MaxLength(500)]
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }

    public List<OrderItem> Items { get; set; } = [];
    public List<OrderPayment> Payments { get; set; } = [];
}

public class OrderItem
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public Order? Order { get; set; }
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    [MaxLength(150)]
    public string ProductName { get; set; } = string.Empty;
    [Column(TypeName = "decimal(18,2)")]
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    [MaxLength(32)]
    public string? SweetLevel { get; set; }
    [MaxLength(32)]
    public string? IceLevel { get; set; }
    [MaxLength(250)]
    public string? Note { get; set; }
    [Column(TypeName = "decimal(18,2)")]
    public decimal LineTotal { get; set; }
}

public class OrderPayment
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public Order? Order { get; set; }
    public int PaymentMethodId { get; set; }
    public PaymentMethod? PaymentMethod { get; set; }
    [MaxLength(120)]
    public string PaymentMethodName { get; set; } = string.Empty;
    [MaxLength(32)]
    public string PaymentMethodType { get; set; } = string.Empty;
    [Column(TypeName = "decimal(18,2)")]
    public decimal Amount { get; set; }
    [Column(TypeName = "decimal(18,2)")]
    public decimal? TenderedAmount { get; set; }
    [Column(TypeName = "decimal(18,2)")]
    public decimal? ChangeAmount { get; set; }
    [MaxLength(120)]
    public string? ReferenceNo { get; set; }
    [MaxLength(1000)]
    public string? PromptPayPayload { get; set; }
    public DateTime PaidAt { get; set; } = DateTime.UtcNow;
}
