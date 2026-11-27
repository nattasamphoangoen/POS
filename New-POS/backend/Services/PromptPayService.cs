using System.Globalization;
using System.Text;

namespace CoffeePos.Api.Services;

public class PromptPayService
{
    /// <summary>
    /// Builds an amount-locked EMVCo PromptPay QR payload from either:
    /// 1) An existing raw EMVCo QR payload decoded from the owner's uploaded PromptPay QR image, OR
    /// 2) A PromptPay ID (10-digit Thai mobile number, 13-digit National ID / Tax ID, or 15-digit e-Wallet ID).
    /// Injects Tag 01 = "12" (Dynamic), Tag 54 = exact formatted amount, and recalculates CRC-16/CCITT-FALSE (Tag 63).
    /// </summary>
    public string GenerateAmountLockedPayload(string? rawEmvPayload, string? promptPayId, decimal amount)
    {
        if (amount <= 0)
            throw new ArgumentException("Amount must be greater than 0.", nameof(amount));

        var amountStr = amount.ToString("0.00", CultureInfo.InvariantCulture);

        if (!string.IsNullOrWhiteSpace(rawEmvPayload))
        {
            var trimmed = rawEmvPayload.Trim();
            if (trimmed.StartsWith("000201", StringComparison.Ordinal))
            {
                return InjectAmountIntoEmvPayload(trimmed, amountStr);
            }
        }

        if (!string.IsNullOrWhiteSpace(promptPayId))
        {
            return BuildFromPromptPayId(promptPayId, amountStr);
        }

        throw new InvalidOperationException("ยังไม่ได้ตั้งค่า PromptPay QR Code กรุณาให้เจ้าของร้านอัปโหลด QR หรือระบุหมายเลขพร้อมเพย์");
    }

    public bool IsValidEmvPayload(string? payload)
    {
        if (string.IsNullOrWhiteSpace(payload)) return false;
        var trimmed = payload.Trim();
        if (!trimmed.StartsWith("000201", StringComparison.Ordinal) || trimmed.Length < 20)
            return false;

        try
        {
            var tags = ParseTlv(trimmed);
            return tags.Any(t => t.Tag == "29" || t.Tag == "30");
        }
        catch
        {
            return false;
        }
    }

    public string? ExtractPromptPayIdFromEmv(string? rawEmvPayload)
    {
        if (string.IsNullOrWhiteSpace(rawEmvPayload)) return null;
        try
        {
            var tags = ParseTlv(rawEmvPayload.Trim());
            var tag29 = tags.FirstOrDefault(t => t.Tag == "29");
            if (string.IsNullOrEmpty(tag29.Tag)) return null;
            var subTags = ParseTlv(tag29.Value);
            var idTag = subTags.FirstOrDefault(t => t.Tag is "01" or "02" or "03");
            if (string.IsNullOrEmpty(idTag.Tag)) return null;

            if (idTag.Tag == "01" && idTag.Value.StartsWith("0066") && idTag.Value.Length == 13)
            {
                return "0" + idTag.Value[4..];
            }
            return idTag.Value;
        }
        catch
        {
            return null;
        }
    }

    private string InjectAmountIntoEmvPayload(string rawEmv, string amountStr)
    {
        var tags = ParseTlv(rawEmv);

        // Remove existing CRC (63), Point of Initiation (01), and Amount (54)
        var filtered = new List<(string Tag, string Value)>();
        bool hasCurrency = false;
        bool hasCountry = false;

        foreach (var (tag, value) in tags)
        {
            if (tag == "63" || tag == "54") continue;
            if (tag == "01")
            {
                // 12 = Dynamic QR (amount locked)
                filtered.Add(("01", "12"));
                continue;
            }
            if (tag == "53") hasCurrency = true;
            if (tag == "58") hasCountry = true;
            filtered.Add((tag, value));
        }

        if (!filtered.Any(t => t.Tag == "01"))
        {
            var idx = filtered.FindIndex(t => t.Tag == "00");
            filtered.Insert(idx >= 0 ? idx + 1 : 0, ("01", "12"));
        }

        if (!hasCurrency)
        {
            filtered.Add(("53", "764"));
        }

        // Insert Tag 54 right after Tag 53 if present, otherwise before 58
        var currencyIdx = filtered.FindIndex(t => t.Tag == "53");
        if (currencyIdx >= 0)
        {
            filtered.Insert(currencyIdx + 1, ("54", amountStr));
        }
        else
        {
            filtered.Add(("54", amountStr));
        }

        if (!hasCountry)
        {
            filtered.Add(("58", "TH"));
        }

        var sb = new StringBuilder();
        foreach (var (tag, value) in filtered)
        {
            sb.Append(FormatTlv(tag, value));
        }
        sb.Append("6304");
        var crc = ComputeCrc16Ccitt(sb.ToString());
        sb.Append(crc);
        return sb.ToString();
    }

    private string BuildFromPromptPayId(string promptPayId, string amountStr)
    {
        var digits = new string(promptPayId.Where(char.IsDigit).ToArray());
        string targetTag;
        string formattedId;

        if (digits.Length == 10 && digits.StartsWith("0"))
        {
            targetTag = "01";
            formattedId = "0066" + digits[1..];
        }
        else if (digits.Length == 11 && digits.StartsWith("66"))
        {
            targetTag = "01";
            formattedId = "00" + digits;
        }
        else if (digits.Length == 13)
        {
            targetTag = "02";
            formattedId = digits;
        }
        else if (digits.Length >= 15)
        {
            targetTag = "03";
            formattedId = digits;
        }
        else
        {
            throw new ArgumentException("รูปแบบหมายเลขพร้อมเพย์ไม่ถูกต้อง (ต้องเป็นเบอร์โทร 10 หลัก, เลขบัตร/ผู้เสียภาษี 13 หลัก หรือ e-Wallet 15 หลัก)");
        }

        var merchantInfo = FormatTlv("00", "A000000677010111") + FormatTlv(targetTag, formattedId);

        var sb = new StringBuilder();
        sb.Append(FormatTlv("00", "01"));          // Payload Format Indicator
        sb.Append(FormatTlv("01", "12"));          // Dynamic QR (locks amount)
        sb.Append(FormatTlv("29", merchantInfo));  // Merchant Account Information (PromptPay)
        sb.Append(FormatTlv("53", "764"));         // Currency THB (764)
        sb.Append(FormatTlv("54", amountStr));     // Transaction Amount (LOCKED)
        sb.Append(FormatTlv("58", "TH"));          // Country Code
        sb.Append("6304");                         // CRC tag + length

        var crc = ComputeCrc16Ccitt(sb.ToString());
        sb.Append(crc);
        return sb.ToString();
    }

    private static string FormatTlv(string tag, string value)
    {
        var byteLen = Encoding.UTF8.GetByteCount(value);
        return $"{tag}{byteLen:D2}{value}";
    }

    private static List<(string Tag, string Value)> ParseTlv(string payload)
    {
        var result = new List<(string Tag, string Value)>();
        int i = 0;
        while (i + 4 <= payload.Length)
        {
            var tag = payload.Substring(i, 2);
            if (!int.TryParse(payload.Substring(i + 2, 2), out int len) || len < 0)
                throw new FormatException($"Invalid TLV length at index {i}");

            i += 4;
            if (i + len > payload.Length)
                throw new FormatException($"TLV value exceeds payload length at tag {tag}");

            var val = payload.Substring(i, len);
            result.Add((tag, val));
            i += len;
        }
        return result;
    }

    private static string ComputeCrc16Ccitt(string input)
    {
        ushort crc = 0xFFFF;
        var bytes = Encoding.UTF8.GetBytes(input);
        foreach (var b in bytes)
        {
            crc ^= (ushort)(b << 8);
            for (int bit = 0; bit < 8; bit++)
            {
                if ((crc & 0x8000) != 0)
                    crc = (ushort)((crc << 1) ^ 0x1021);
                else
                    crc <<= 1;
            }
        }
        return crc.ToString("X4");
    }
}
