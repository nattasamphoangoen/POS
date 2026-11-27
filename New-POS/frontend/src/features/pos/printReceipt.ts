import { formatBaht } from "../../services/api";
import type { CompletedReceipt } from "../../types/pos.types";

export function buildReceiptHtml(receipt: CompletedReceipt): string {
  const paidDateStr = new Date(receipt.paidAt || Date.now()).toLocaleString(
    "th-TH",
  );

  const itemsHtml = receipt.items
    .map((item) => {
      const opts = [item.sweetLevel, item.iceLevel, item.note]
        .filter(Boolean)
        .join(" • ");
      return `
        <div style="margin-bottom:4px;">
          <div class="row bold">
            <span>${item.productName} &times; ${item.quantity}</span>
            <span>${formatBaht(item.lineTotal)}</span>
          </div>
          ${opts ? `<div class="small" style="padding-left:6px;">${opts}</div>` : ""}
        </div>
      `;
    })
    .join("");

  const paymentsHtml = receipt.payments
    .map(
      (p) => `
      <div class="row">
        <span>ชำระโดย (${p.paymentMethodName})</span>
        <span>${formatBaht(p.tenderedAmount ?? p.amount)}</span>
      </div>
    `,
    )
    .join("");

  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>ใบเสร็จ ${receipt.orderNumber}</title>
  <style>
    @page { size: 80mm auto; margin: 3mm; }
    body { font-family: "Prompt", "Sarabun", sans-serif; font-size: 12px; color: #000; margin: 0; padding: 4px; width: 72mm; }
    .center { text-align: center; }
    .queue-box { border: 2px dashed #000; padding: 6px; margin: 8px 0; text-align: center; }
    .queue-num { font-size: 30px; font-weight: 800; line-height: 1.1; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    .bold { font-weight: 700; }
    .small { font-size: 11px; color: #333; }
    hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
  </style>
</head>
<body>
  <div class="center">
    <div class="bold" style="font-size:16px;">coT Coffee Shop</div>
    <div class="small">ใบเสร็จรับเงิน / ใบรับเครื่องดื่ม</div>
  </div>
  <div class="queue-box">
    <div class="small">หมายเลขคิว (Queue No.)</div>
    <div class="queue-num">${receipt.queueNumber}</div>
  </div>
  <div class="small">
    <div class="row"><span>เลขที่บิล:</span><span>${receipt.orderNumber}</span></div>
    <div class="row"><span>วันที่:</span><span>${paidDateStr}</span></div>
    ${receipt.staffName ? `<div class="row"><span>พนักงาน:</span><span>${receipt.staffName}</span></div>` : ""}
  </div>
  <hr />
  ${itemsHtml}
  <hr />
  <div class="row"><span>ยอดรวมย่อย</span><span>${formatBaht(receipt.subtotal)}</span></div>
  ${receipt.discount > 0 ? `<div class="row"><span>ส่วนลด</span><span>-${formatBaht(receipt.discount)}</span></div>` : ""}
  <div class="row bold" style="font-size:15px;margin-top:2px;"><span>ยอดสุทธิ</span><span>${formatBaht(receipt.totalAmount)}</span></div>
  <hr />
  ${paymentsHtml}
  ${receipt.totalChange > 0 ? `<div class="row bold" style="font-size:13px;margin-top:2px;"><span>เงินทอน</span><span>${formatBaht(receipt.totalChange)}</span></div>` : ""}
  ${receipt.note ? `<div class="small" style="margin-top:6px;">หมายเหตุ: ${receipt.note}</div>` : ""}
  <div class="center small" style="margin-top:10px;">ขอบคุณที่ใช้บริการ coT Coffee</div>
</body>
</html>`;
}

/**
 * Triggers automatic receipt printing using a hidden iframe (avoids popup blockers).
 * When Chrome/Edge is launched with --kiosk-printing, this prints silently without a print dialog.
 */
export function printReceiptAuto(receipt: CompletedReceipt): void {
  const existing = document.getElementById("pos-auto-print-frame");
  if (existing) existing.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "pos-auto-print-frame";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(buildReceiptHtml(receipt));
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 2000);
  }, 150);
}
