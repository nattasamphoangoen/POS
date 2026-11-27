import React, { useRef } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { formatBaht } from "../../services/api";
import type { CompletedReceipt } from "../../types/pos.types";

interface ReceiptDialogProps {
  receipt: CompletedReceipt | null;
  onClose: () => void;
}

export const ReceiptDialog: React.FC<ReceiptDialogProps> = ({
  receipt,
  onClose,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!receipt) return null;

  const handlePrint = () => {
    const content = printRef.current?.innerHTML;
    if (!content) return;
    const win = window.open("", "PrintReceipt", "width=360,height=640");
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>ใบเสร็จ ${receipt.orderNumber}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body { font-family: "Prompt", "Sarabun", sans-serif; font-size: 12px; color: #000; margin: 0; padding: 6px; width: 72mm; }
    .center { text-align: center; }
    .queue-box { border: 2px dashed #000; padding: 6px; margin: 8px 0; text-align: center; }
    .queue-num { font-size: 28px; font-weight: 800; line-height: 1.1; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    .bold { font-weight: 700; }
    .small { font-size: 11px; color: #333; }
    hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
  </style>
</head>
<body>${content}</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 200);
  };

  const paidDateStr = new Date(receipt.paidAt || Date.now()).toLocaleString(
    "th-TH",
  );

  return (
    <Dialog open={!!receipt} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle
        sx={{ py: 1, display: "flex", alignItems: "center", gap: 0.75 }}
      >
        <CheckCircleIcon color="success" />
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          ชำระเงินสำเร็จ • ใบเสร็จรับเงิน
        </Typography>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 1.5, bgcolor: "#FAFAFA" }}>
        <Box
          ref={printRef}
          sx={{
            bgcolor: "#fff",
            p: 1.5,
            borderRadius: 1,
            border: "1px dashed #BDBDBD",
            fontFamily: '"Prompt", "Sarabun", sans-serif',
          }}
        >
          <div className="center" style={{ textAlign: "center" }}>
            <div className="bold" style={{ fontWeight: 700, fontSize: 16 }}>
              coT Coffee Shop
            </div>
            <div className="small" style={{ fontSize: 11, color: "#555" }}>
              ใบเสร็จรับเงิน / ใบรับเครื่องดื่ม
            </div>
          </div>

          <div
            className="queue-box"
            style={{
              border: "2px dashed #4E342E",
              borderRadius: 6,
              padding: "6px 8px",
              margin: "8px 0",
              textAlign: "center",
            }}
          >
            <div className="small" style={{ fontSize: 11, color: "#555" }}>
              หมายเลขคิว (Queue No.)
            </div>
            <div
              className="queue-num"
              style={{
                fontSize: 30,
                fontWeight: 800,
                color: "#4E342E",
                lineHeight: 1.15,
              }}
            >
              {receipt.queueNumber}
            </div>
          </div>

          <div
            className="small"
            style={{ fontSize: 11, color: "#555", marginBottom: 6 }}
          >
            <div
              className="row"
              style={{ display: "flex", justifyContent: "space-between" }}
            >
              <span>เลขที่บิล:</span>
              <span>{receipt.orderNumber}</span>
            </div>
            <div
              className="row"
              style={{ display: "flex", justifyContent: "space-between" }}
            >
              <span>วันที่:</span>
              <span>{paidDateStr}</span>
            </div>
            {receipt.staffName && (
              <div
                className="row"
                style={{ display: "flex", justifyContent: "space-between" }}
              >
                <span>พนักงาน:</span>
                <span>{receipt.staffName}</span>
              </div>
            )}
          </div>

          <hr
            style={{
              border: "none",
              borderTop: "1px dashed #999",
              margin: "6px 0",
            }}
          />

          {receipt.items.map((item, idx) => {
            const opts = [item.sweetLevel, item.iceLevel, item.note]
              .filter(Boolean)
              .join(" • ");
            return (
              <div key={idx} style={{ marginBottom: 4 }}>
                <div
                  className="row"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 600,
                    fontSize: 13,
                  }}
                >
                  <span>
                    {item.productName} × {item.quantity}
                  </span>
                  <span>{formatBaht(item.lineTotal)}</span>
                </div>
                {opts && (
                  <div
                    className="small"
                    style={{ fontSize: 11, color: "#666", paddingLeft: 6 }}
                  >
                    {opts}
                  </div>
                )}
              </div>
            );
          })}

          <hr
            style={{
              border: "none",
              borderTop: "1px dashed #999",
              margin: "6px 0",
            }}
          />

          <div
            className="row"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
            }}
          >
            <span>ยอดรวมย่อย</span>
            <span>{formatBaht(receipt.subtotal)}</span>
          </div>
          {receipt.discount > 0 && (
            <div
              className="row"
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 12,
                color: "#D32F2F",
              }}
            >
              <span>ส่วนลด</span>
              <span>-{formatBaht(receipt.discount)}</span>
            </div>
          )}
          <div
            className="row bold"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 15,
              fontWeight: 700,
              marginTop: 2,
            }}
          >
            <span>ยอดสุทธิ</span>
            <span>{formatBaht(receipt.totalAmount)}</span>
          </div>

          <hr
            style={{
              border: "none",
              borderTop: "1px dashed #999",
              margin: "6px 0",
            }}
          />

          {receipt.payments.map((p, idx) => (
            <div key={idx} style={{ fontSize: 12 }}>
              <div
                className="row"
                style={{ display: "flex", justifyContent: "space-between" }}
              >
                <span>ชำระโดย ({p.paymentMethodName})</span>
                <span>{formatBaht(p.tenderedAmount ?? p.amount)}</span>
              </div>
            </div>
          ))}
          {receipt.totalChange > 0 && (
            <div
              className="row bold"
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 13,
                fontWeight: 700,
                marginTop: 2,
              }}
            >
              <span>เงินทอน</span>
              <span>{formatBaht(receipt.totalChange)}</span>
            </div>
          )}

          {receipt.note && (
            <div className="small" style={{ fontSize: 11, marginTop: 6 }}>
              หมายเหตุ: {receipt.note}
            </div>
          )}

          <div
            className="center small"
            style={{
              textAlign: "center",
              fontSize: 11,
              color: "#666",
              marginTop: 10,
            }}
          >
            ขอบคุณที่ใช้บริการ coT Coffee
          </div>
        </Box>
      </DialogContent>

      <Divider />
      <DialogActions sx={{ p: 1, justifyContent: "space-between" }}>
        <Button onClick={onClose} color="inherit">
          ปิด / รับออเดอร์ถัดไป
        </Button>
        <Stack direction="row" spacing={0.5}>
          <Button
            variant="contained"
            startIcon={<PrintIcon />}
            onClick={handlePrint}
          >
            พิมพ์ใบเสร็จ
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
};
