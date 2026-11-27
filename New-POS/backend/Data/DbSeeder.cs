using CoffeePos.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace CoffeePos.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        await db.Database.EnsureCreatedAsync();

        // 1. Seed Users (4 Roles)
        if (!await db.Users.AnyAsync())
        {
            var users = new List<User>
            {
                new()
                {
                    Username = "owner",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Owner@123"),
                    FullName = "เจ้าของร้าน (Superadmin)",
                    Role = Roles.SuperAdmin,
                    Phone = "081-000-0001"
                },
                new()
                {
                    Username = "manager",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Manager@123"),
                    FullName = "ผู้จัดการร้าน (Admin2)",
                    Role = Roles.Admin2,
                    Phone = "081-000-0002"
                },
                new()
                {
                    Username = "staff",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Staff@123"),
                    FullName = "พนักงานแคชเชียร์ (Admin1)",
                    Role = Roles.Admin1,
                    Phone = "081-000-0003"
                },
                new()
                {
                    Username = "customer",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("User@123"),
                    FullName = "ลูกค้าทั่วไป (User)",
                    Role = Roles.User,
                    Phone = "089-123-4567"
                }
            };
            db.Users.AddRange(users);
            await db.SaveChangesAsync();
        }

        // 2. Seed Categories & Products
        if (!await db.Categories.AnyAsync())
        {
            var catCoffee = new Category { Name = "กาแฟ (Coffee)", DisplayOrder = 1 };
            var catNonCoffee = new Category { Name = "เครื่องดื่มอื่นๆ (Non-Coffee)", DisplayOrder = 2 };
            var catBakery = new Category { Name = "เบเกอรี่ (Bakery)", DisplayOrder = 3 };
            var catAddon = new Category { Name = "ท็อปปิ้ง / เพิ่มเติม", DisplayOrder = 4 };

            db.Categories.AddRange(catCoffee, catNonCoffee, catBakery, catAddon);
            await db.SaveChangesAsync();

            var products = new List<Product>
            {
                new() { CategoryId = catCoffee.Id, Name = "เอสเปรสโซ่ (Espresso)", Price = 65, Description = "กาแฟเข้มข้นสไตล์ไทย" },
                new() { CategoryId = catCoffee.Id, Name = "อเมริกาโน่ (Americano)", Price = 60, Description = "คั่วกลาง-เข้ม หอมละมุน" },
                new() { CategoryId = catCoffee.Id, Name = "ลาเต้ (Latte)", Price = 75, Description = "เอสเปรสโซ่ช็อตผสมนมสดแท้" },
                new() { CategoryId = catCoffee.Id, Name = "คาปูชิโน่ (Cappuccino)", Price = 75, Description = "ฟองนมนุ่มละมุน" },
                new() { CategoryId = catCoffee.Id, Name = "มอคค่า (Mocha)", Price = 80, Description = "กาแฟผสมช็อกโกแลตเข้มข้น" },
                new() { CategoryId = catCoffee.Id, Name = "คาราเมลมัคคิอาโต้ (Caramel Macchiato)", Price = 85, Description = "หอมซอสคาราเมลโฮมเมด" },
                new() { CategoryId = catCoffee.Id, Name = "อเมริกาโน่น้ำส้ม (Orange Americano)", Price = 85, Description = "น้ำส้มคั้นสดท็อปด้วยเอสเปรสโซ่" },
                new() { CategoryId = catNonCoffee.Id, Name = "มัทฉะลาเต้ (Matcha Latte)", Price = 85, Description = "ผงมัทฉะแท้นำเข้าจากอุจิ" },
                new() { CategoryId = catNonCoffee.Id, Name = "ชาไทย (Thai Milk Tea)", Price = 60, Description = "ชาไทยเข้มข้น หอมมัน" },
                new() { CategoryId = catNonCoffee.Id, Name = "โกโก้ (Cocoa)", Price = 65, Description = "โกโก้ดัตช์เข้มข้น" },
                new() { CategoryId = catNonCoffee.Id, Name = "ชาเขียวลิ้นจี่ (Lychee Green Tea)", Price = 70, Description = "สดชื่นหอมกลิ่นลิ้นจี่" },
                new() { CategoryId = catBakery.Id, Name = "ครัวซองต์เนยสด (Butter Croissant)", Price = 75, Description = "อบสดใหม่ทุกวัน หอมเนยฝรั่งเศส" },
                new() { CategoryId = catBakery.Id, Name = "ชีสเค้กหน้าไหม้ (Basque Cheesecake)", Price = 115, Description = "เนื้อเนียนนุ่ม ละลายในปาก" },
                new() { CategoryId = catBakery.Id, Name = "บราวนี่ช็อกโกแลต (Fudge Brownie)", Price = 65, Description = "ดาร์กช็อกโกแลต 70%" },
                new() { CategoryId = catAddon.Id, Name = "เพิ่มช็อตกาแฟ (Extra Shot)", Price = 20, Description = "เอสเปรสโซ่ 1 ช็อต" },
                new() { CategoryId = catAddon.Id, Name = "เปลี่ยนเป็นนมโอ๊ต (Oat Milk)", Price = 25, Description = "นมโอ๊ตบาริสต้า" }
            };
            db.Products.AddRange(products);
            await db.SaveChangesAsync();
        }
        else
        {
            // Normalize legacy seeded names that hardcoded "เย็น" / "Iced" so staff can choose ร้อน/เย็น/ปั่น cleanly
            var renameMap = new Dictionary<string, string>
            {
                ["เอสเปรสโซ่เย็น (Iced Espresso)"] = "เอสเปรสโซ่ (Espresso)",
                ["อเมริกาโน่เย็น (Iced Americano)"] = "อเมริกาโน่ (Americano)",
                ["ลาเต้เย็น (Iced Latte)"] = "ลาเต้ (Latte)",
                ["คาปูชิโน่เย็น (Iced Cappuccino)"] = "คาปูชิโน่ (Cappuccino)",
                ["มอคค่าเย็น (Iced Mocha)"] = "มอคค่า (Mocha)",
                ["ชาไทยเย็น (Thai Milk Tea)"] = "ชาไทย (Thai Milk Tea)",
                ["โกโก้เย็น (Iced Cocoa)"] = "โกโก้ (Cocoa)"
            };
            var existingProducts = await db.Products.Where(p => renameMap.Keys.Contains(p.Name)).ToListAsync();
            if (existingProducts.Count > 0)
            {
                foreach (var p in existingProducts) p.Name = renameMap[p.Name];
                await db.SaveChangesAsync();
            }
        }

        // 3. Seed Payment Methods (Flexible / Unlimited)
        if (!await db.PaymentMethods.AnyAsync())
        {
            var methods = new List<PaymentMethod>
            {
                new() { Code = "CASH", Name = "เงินสด (Cash)", Type = "cash", Description = "ชำระเงินสดที่เคาน์เตอร์ พร้อมคำนวณเงินทอน", DisplayOrder = 1 },
                new() { Code = "PROMPTPAY_QR", Name = "PromptPay QR (ล็อกยอดเงิน)", Type = "promptpay", Description = "สแกน QR พร้อมเพย์ที่จอฝั่งลูกค้า ล็อกยอดอัตโนมัติ", DisplayOrder = 2 },
                new() { Code = "CREDIT_CARD", Name = "บัตรเครดิต / เดบิต", Type = "card", Description = "Visa / Mastercard / JCB / UnionPay", DisplayOrder = 3 },
                new() { Code = "TRUEMONEY", Name = "TrueMoney Wallet", Type = "ewallet", Description = "ชำระผ่านแอป TrueMoney", DisplayOrder = 4 },
                new() { Code = "LINEPAY", Name = "Rabbit LINE Pay", Type = "ewallet", Description = "ชำระผ่าน Rabbit LINE Pay", DisplayOrder = 5 },
                new() { Code = "BANK_TRANSFER", Name = "โอนผ่านบัญชีธนาคาร", Type = "transfer", Description = "โอนเข้าบัญชีธนาคารของร้าน", DisplayOrder = 6 }
            };
            db.PaymentMethods.AddRange(methods);
            await db.SaveChangesAsync();
        }
        else
        {
            // Ensure Cash is first (DisplayOrder = 1) and PromptPay QR is second (DisplayOrder = 2)
            var cashMethod = await db.PaymentMethods.FirstOrDefaultAsync(m => m.Code == "CASH");
            var ppMethod = await db.PaymentMethods.FirstOrDefaultAsync(m => m.Code == "PROMPTPAY_QR");
            if (cashMethod is not null && ppMethod is not null && cashMethod.DisplayOrder > ppMethod.DisplayOrder)
            {
                cashMethod.DisplayOrder = 1;
                ppMethod.DisplayOrder = 2;
                await db.SaveChangesAsync();
            }
        }

        // 4. Seed Default PromptPay QR Setting (Owner can upload their own QR image/payload anytime)
        if (!await db.QrSettings.AnyAsync())
        {
            var owner = await db.Users.FirstOrDefaultAsync(u => u.Role == Roles.SuperAdmin);
            db.QrSettings.Add(new QrSetting
            {
                Label = "PromptPay หลักของร้าน coT Coffee",
                AccountName = "ร้านกาแฟ coT Coffee",
                PromptPayId = "0812345678",
                IsActive = true,
                UploadedByUserId = owner?.Id,
                UpdatedAt = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
        }

        // 5. Seed Sample Paid Orders across Today, This Month, Previous Months, Previous Year for Dashboard Demo
        if (!await db.Orders.AnyAsync())
        {
            var staff = await db.Users.FirstAsync(u => u.Role == Roles.Admin1);
            var customer = await db.Users.FirstOrDefaultAsync(u => u.Role == Roles.User);
            var products = await db.Products.ToListAsync();
            var methods = await db.PaymentMethods.ToListAsync();
            var rng = new Random(2026);
            var now = DateTime.Now;

            var sampleDates = new List<DateTime>
            {
                now.AddHours(-3),
                now.AddHours(-2),
                now.AddHours(-1),
                now.AddDays(-1).AddHours(-2),
                now.AddDays(-2).AddHours(-3),
                now.AddDays(-3).AddHours(-1),
                now.AddDays(-5),
                now.AddDays(-8),
                now.AddDays(-12),
                now.AddMonths(-1),
                now.AddMonths(-1).AddDays(-4),
                now.AddMonths(-2),
                now.AddMonths(-3),
                now.AddMonths(-5),
                now.AddYears(-1),
                now.AddYears(-1).AddMonths(-2)
            };

            int seq = 1;
            foreach (var dt in sampleDates)
            {
                var itemCount = rng.Next(1, 4);
                var order = new Order
                {
                    OrderNumber = $"COT-{dt:yyyyMMdd}-{seq:D4}",
                    StaffUserId = staff.Id,
                    CustomerUserId = seq % 3 == 0 ? customer?.Id : null,
                    Status = "Paid",
                    CreatedAt = dt,
                    PaidAt = dt.AddMinutes(1)
                };

                decimal subtotal = 0;
                for (int i = 0; i < itemCount; i++)
                {
                    var prod = products[rng.Next(products.Count)];
                    var qty = rng.Next(1, 3);
                    var lineTotal = prod.Price * qty;
                    subtotal += lineTotal;
                    order.Items.Add(new OrderItem
                    {
                        ProductId = prod.Id,
                        ProductName = prod.Name,
                        UnitPrice = prod.Price,
                        Quantity = qty,
                        SweetLevel = "หวาน 50%",
                        IceLevel = "น้ำแข็งปกติ",
                        LineTotal = lineTotal
                    });
                }

                order.Subtotal = subtotal;
                order.Discount = 0;
                order.TotalAmount = subtotal;

                var method = methods[seq % 3]; // rotate PromptPay, Cash, Card
                order.Payments.Add(new OrderPayment
                {
                    PaymentMethodId = method.Id,
                    PaymentMethodName = method.Name,
                    PaymentMethodType = method.Type,
                    Amount = order.TotalAmount,
                    TenderedAmount = method.Type == "cash" ? Math.Ceiling(order.TotalAmount / 100m) * 100m : order.TotalAmount,
                    ChangeAmount = method.Type == "cash" ? (Math.Ceiling(order.TotalAmount / 100m) * 100m) - order.TotalAmount : 0,
                    PaidAt = dt.AddMinutes(1)
                });

                db.Orders.Add(order);
                seq++;
            }

            await db.SaveChangesAsync();
        }
    }
}
