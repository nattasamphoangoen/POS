import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/Delete";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import TvIcon from "@mui/icons-material/Tv";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AddIcon from "@mui/icons-material/Add";
import { QRCodeSVG } from "qrcode.react";
import { api, API_BASE_URL, formatTHB } from "../../services/api";
import type { CartItem, PaymentMethod } from "../../types/pos.types";

interface PaymentLeg {
  id: string;
  paymentMethodId: number;
  methodName: string;
  methodType: string;
  amount: number;
  tenderedAmount?: number;
  referenceNo?: string;
}

interface PaymentDialogProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentMethods: PaymentMethod[];
  onOrderCompleted: (orderNumber: string, changeAmount: number) => void;
}

export const PaymentDialog: React.FC<PaymentDialogProps> = ({
  open,
  onClose,
  items,
  subtotal,
  discount,
  totalAmount,
  paymentMethods,
  onOrderCompleted,
}) => {
  const [selectedMethodId, setSelectedMethodId] = useState<number>(0);
  const [payAmount, setPayAmount] = useState<string>("");
  const [cashTendered, setCashTendered] = useState<string>("");
  const [referenceNo, setReferenceNo] = useState<string>("");
  const [legs, setLegs] = useState<PaymentLeg[]>([]);
  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [qrAccountName, setQrAccountName] = useState<string>("");
  const [qrLockedAmount, setQrLockedAmount] = useState<number>(0);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const selectedMethod = useMemo(
    () =>
      paymentMethods.find((m) => m.id === selectedMethodId) ||
      paymentMethods[0],
    [paymentMethods, selectedMethodId],
  );

  const paidSoFar = useMemo(
    () => legs.reduce((sum, l) => sum + l.amount, 0),
    [legs],
  );
  const remaining = Math.max(0, Number((totalAmount - paidSoFar).toFixed(2)));

  useEffect(() => {
    if (open) {
      const defaultMethod =
        paymentMethods.find((m) => m.type === "promptpay") || paymentMethods[0];
      setSelectedMethodId(defaultMethod?.id || 0);
      setLegs([]);
      setPayAmount(totalAmount.toFixed(2));
      setCashTendered(totalAmount.toFixed(2));
      setReferenceNo("");
      setQrPayload(null);
      setQrImageUrl(null);
      setError("");
    }
  }, [open, totalAmount, paymentMethods]);

  useEffect(() => {
    if (open) {
      setPayAmount(remaining.toFixed(2));
      setCashTendered(remaining.toFixed(2));
    }
  }, [remaining, open]);

  const pushToCustomerMonitor = async (
    method: PaymentMethod,
    amountToShow: number,
  ) => {
    setError("");
    try {
      const res = await api.post("/customerdisplay/push", {
        mode: "payment",
        items: items.map((i) => ({
          productName: i.productName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.unitPrice * i.quantity,
          sweetLevel: i.sweetLevel,
          iceLevel: i.iceLevel,
          note: i.note,
        })),
        subtotal,
        discount,
        totalAmount,
        paidAmount: paidSoFar,
        remainingAmount: amountToShow,
        paymentMethodName: method.name,
        paymentMethodType: method.type,
        generatePromptPayQr: method.type === "promptpay",
        qrAmount: amountToShow,
        message:
          method.type === "promptpay"
            ? `กรุณาสแกน QR พร้อมเพย์ ยอดเงินล็อกไว้ที่ ฿${formatTHB(amountToShow)}`
            : `ชำระเงินผ่าน ${method.name} ยอด ฿${formatTHB(amountToShow)}`,
      });

      if (method.type === "promptpay") {
        setQrPayload(res.data.promptPayPayload || null);
        setQrImageUrl(res.data.originalQrImageUrl || null);
        setQrAccountName(res.data.accountName || "");
        setQrLockedAmount(amountToShow);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "ไม่สามารถส่งข้อมูลไปยังจอฝั่งลูกค้าได้";
      setError(msg);
    }
  };

  // Auto-push PromptPay QR to customer display when selecting PromptPay method
  useEffect(() => {
    if (!open || !selectedMethod) return;
    const amt = Number(payAmount) || remaining;
    if (selectedMethod.type === "promptpay" && amt > 0) {
      pushToCustomerMonitor(selectedMethod, amt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedMethod?.id]);

  const handleAddSplitLeg = () => {
    if (!selectedMethod) return;
    const amt = Number(payAmount);
    if (isNaN(amt) || amt <= 0) {
      setError("กรุณาระบุจำนวนเงินที่ถูกต้อง");
      return;
    }
    const effectiveAmt = Math.min(amt, remaining);
    const tendered =
      selectedMethod.type === "cash"
        ? Math.max(effectiveAmt, Number(cashTendered) || effectiveAmt)
        : effectiveAmt;

    setLegs((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        paymentMethodId: selectedMethod.id,
        methodName: selectedMethod.name,
        methodType: selectedMethod.type,
        amount: effectiveAmt,
        tenderedAmount: tendered,
        referenceNo: referenceNo.trim() || undefined,
      },
    ]);
    setReferenceNo("");
    setError("");
  };

  const handleConfirmPayment = async () => {
    if (!selectedMethod) return;
    setError("");

    const finalLegs = [...legs];
    if (remaining > 0) {
      const amt = Number(payAmount);
      if (isNaN(amt) || amt < remaining) {
        setError(
          `ยังมียอดค้างชำระ ฿${formatTHB(remaining)} กรุณาเพิ่มช่องทางชำระเงินให้ครบ`,
        );
        return;
      }
      const tendered =
        selectedMethod.type === "cash"
          ? Math.max(remaining, Number(cashTendered) || remaining)
          : remaining;
      finalLegs.push({
        id: "final",
        paymentMethodId: selectedMethod.id,
        methodName: selectedMethod.name,
        methodType: selectedMethod.type,
        amount: remaining,
        tenderedAmount: tendered,
        referenceNo: referenceNo.trim() || undefined,
      });
    }

    setLoading(true);
    try {
      const res = await api.post("/orders/checkout", {
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          sweetLevel: i.sweetLevel,
          iceLevel: i.iceLevel,
          note: i.note,
        })),
        payments: finalLegs.map((l) => ({
          paymentMethodId: l.paymentMethodId,
          amount: l.amount,
          tenderedAmount: l.tenderedAmount,
          referenceNo: l.referenceNo,
        })),
        discount,
      });

      onOrderCompleted(res.data.orderNumber, res.data.totalChange || 0);
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "บันทึกการชำระเงินไม่สำเร็จ";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const cashChange =
    selectedMethod?.type === "cash"
      ? Math.max(0, (Number(cashTendered) || 0) - (Number(payAmount) || 0))
      : 0;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle
        sx={{
          py: 1,
          px: 1.5,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography variant="subtitle1">
          ชำระเงิน (รองรับหลายช่องทาง / แยกจ่าย)
        </Typography>
        <Chip label={`ยอดสุทธิ ฿${formatTHB(totalAmount)}`} color="primary" />
      </DialogTitle>

      <DialogContent dividers sx={{ p: 1.5 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1.2fr 1fr" },
            gap: 1.5,
          }}
        >
          {/* Left: Payment Methods & Split Controls */}
          <Stack spacing={1}>
            <Typography variant="caption" color="text.secondary">
              เลือกรูปแบบการชำระเงิน
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
              {paymentMethods.map((m) => (
                <Button
                  key={m.id}
                  variant={
                    selectedMethod?.id === m.id ? "contained" : "outlined"
                  }
                  color={m.type === "promptpay" ? "secondary" : "primary"}
                  onClick={() => setSelectedMethodId(m.id)}
                  startIcon={
                    m.type === "promptpay" ? <QrCode2Icon /> : undefined
                  }
                >
                  {m.name}
                </Button>
              ))}
            </Box>

            <Divider />

            <Stack direction="row" spacing={1}>
              <TextField
                label="ยอดชำระช่องทางนี้ (บาท)"
                type="number"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                fullWidth
              />
              {selectedMethod?.type === "cash" && (
                <TextField
                  label="รับเงินสดมา (บาท)"
                  type="number"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  fullWidth
                />
              )}
            </Stack>

            {selectedMethod?.type === "cash" && (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: "center", flexWrap: "wrap" }}
              >
                {[50, 100, 500, 1000].map((bill) => (
                  <Chip
                    key={bill}
                    label={`฿${bill}`}
                    variant="outlined"
                    onClick={() => setCashTendered(String(bill))}
                    clickable
                  />
                ))}
                <Chip
                  label={`พอดี (฿${formatTHB(Number(payAmount) || 0)})`}
                  color="success"
                  variant="outlined"
                  onClick={() => setCashTendered(payAmount)}
                  clickable
                />
                <Typography
                  variant="body2"
                  color="success.main"
                  sx={{ fontWeight: 700, ml: "auto" }}
                >
                  เงินทอน: ฿{formatTHB(cashChange)}
                </Typography>
              </Stack>
            )}

            {selectedMethod?.type !== "cash" && (
              <TextField
                label="เลขอ้างอิง / หมายเหตุสลิป (ถ้ามี)"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                fullWidth
              />
            )}

            <Stack direction="row" spacing={1}>
              {selectedMethod && (
                <Button
                  variant="outlined"
                  color="secondary"
                  startIcon={<TvIcon />}
                  onClick={() =>
                    pushToCustomerMonitor(
                      selectedMethod,
                      Number(payAmount) || remaining,
                    )
                  }
                  fullWidth
                >
                  ส่งไปแสดงที่จอฝั่งลูกค้า
                </Button>
              )}
              {remaining > 0 &&
                Number(payAmount) > 0 &&
                Number(payAmount) < remaining && (
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={handleAddSplitLeg}
                    fullWidth
                  >
                    เพิ่มเป็นยอดแยกจ่าย
                  </Button>
                )}
            </Stack>

            {/* Split payment list */}
            {legs.length > 0 && (
              <Paper variant="outlined" sx={{ p: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  รายการชำระเงินที่เพิ่มแล้ว (แยกจ่าย)
                </Typography>
                <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                  {legs.map((leg) => (
                    <Box
                      key={leg.id}
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="body2">
                        {leg.methodName}:{" "}
                        <strong>฿{formatTHB(leg.amount)}</strong>
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={() =>
                          setLegs((prev) => prev.filter((l) => l.id !== leg.id))
                        }
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                  <Divider />
                  <Typography
                    variant="body2"
                    color="error.main"
                    sx={{ fontWeight: 700 }}
                  >
                    ยอดค้างชำระคงเหลือ: ฿{formatTHB(remaining)}
                  </Typography>
                </Stack>
              </Paper>
            )}
          </Stack>

          {/* Right: Live PromptPay Amount-Locked QR Preview */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.5,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: "#FAF8F5",
            }}
          >
            {selectedMethod?.type === "promptpay" ? (
              <>
                <Chip
                  label="PromptPay QR ล็อกยอดเงินอัตโนมัติ"
                  color="secondary"
                  sx={{ mb: 1 }}
                />
                {qrPayload ? (
                  <Box
                    sx={{
                      p: 1.5,
                      bgcolor: "#fff",
                      borderRadius: 2,
                      border: "1px solid #ddd",
                    }}
                  >
                    <QRCodeSVG value={qrPayload} size={180} level="M" />
                  </Box>
                ) : qrImageUrl ? (
                  <Box
                    component="img"
                    src={`${API_BASE_URL}${qrImageUrl}`}
                    alt="PromptPay QR"
                    sx={{
                      width: 180,
                      height: 180,
                      objectFit: "contain",
                      bgcolor: "#fff",
                      p: 0.5,
                      borderRadius: 1,
                    }}
                  />
                ) : (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ textAlign: "center" }}
                  >
                    กดปุ่ม "ส่งไปแสดงที่จอฝั่งลูกค้า" เพื่อสร้าง QR ล็อกยอด
                  </Typography>
                )}
                <Typography variant="h6" color="primary" sx={{ mt: 1 }}>
                  ฿{formatTHB(qrLockedAmount || Number(payAmount) || remaining)}
                </Typography>
                {qrAccountName && (
                  <Typography variant="caption" color="text.secondary">
                    ชื่อบัญชี: {qrAccountName}
                  </Typography>
                )}
                <Typography
                  variant="caption"
                  color="success.main"
                  sx={{ mt: 0.5 }}
                >
                  แสดงผลบนจอ Monitor ฝั่งลูกค้าแล้ว
                </Typography>
              </>
            ) : (
              <Stack spacing={0.5} sx={{ alignItems: "center" }}>
                <Typography variant="subtitle2" color="primary">
                  {selectedMethod?.name}
                </Typography>
                <Typography variant="h5" color="primary">
                  ฿{formatTHB(Number(payAmount) || remaining)}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ textAlign: "center" }}
                >
                  สามารถกด "ส่งไปแสดงที่จอฝั่งลูกค้า"
                  เพื่อให้ลูกค้าตรวจสอบยอดก่อนยืนยันได้
                </Typography>
              </Stack>
            )}
          </Paper>
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 1 }}>
        <Button onClick={onClose} color="inherit">
          ยกเลิก
        </Button>
        <Button
          variant="contained"
          color="success"
          startIcon={<CheckCircleIcon />}
          onClick={handleConfirmPayment}
          disabled={loading}
        >
          {loading
            ? "กำลังบันทึก..."
            : `ยืนยันรับชำระเงิน (฿${formatTHB(totalAmount)})`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
