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
import DeleteIcon from "@mui/icons-material/Delete";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import TvIcon from "@mui/icons-material/Tv";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AddIcon from "@mui/icons-material/Add";
import { QRCodeSVG } from "qrcode.react";
import { api, formatBaht } from "../../services/api";
import type {
  CartItem,
  CompletedReceipt,
  PaymentMethod,
} from "../../types/pos.types";

interface PaymentEntry {
  id: string;
  paymentMethodId: number;
  paymentMethodName: string;
  paymentMethodType: string;
  amount: number;
  tenderedAmount?: number;
  referenceNo?: string;
}

interface CheckoutDialogProps {
  open: boolean;
  onClose: () => void;
  queueNumber: string;
  cart: CartItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  orderNote: string;
  paymentMethods: PaymentMethod[];
  onCompleted: (receipt: CompletedReceipt) => void;
}

export const CheckoutDialog: React.FC<CheckoutDialogProps> = ({
  open,
  onClose,
  queueNumber,
  cart,
  subtotal,
  discount,
  totalAmount,
  orderNote,
  paymentMethods,
  onCompleted,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(
    null,
  );
  const [amountInput, setAmountInput] = useState<string>("");
  const [tenderedInput, setTenderedInput] = useState<string>("");
  const [referenceInput, setReferenceInput] = useState<string>("");
  const [entries, setEntries] = useState<PaymentEntry[]>([]);
  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [qrAccountName, setQrAccountName] = useState<string>("");
  const [qrFallbackImage, setQrFallbackImage] = useState<string | null>(null);
  const [qrLockedAmount, setQrLockedAmount] = useState<number>(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const paidSoFar = useMemo(
    () => entries.reduce((sum, e) => sum + e.amount, 0),
    [entries],
  );
  const remaining = useMemo(
    () => Math.max(0, Number((totalAmount - paidSoFar).toFixed(2))),
    [totalAmount, paidSoFar],
  );

  useEffect(() => {
    if (open) {
      setEntries([]);
      setError("");
      setQrPayload(null);
      setQrFallbackImage(null);
      setReferenceInput("");
      const defaultMethod =
        paymentMethods.find((m) => m.type === "cash") ||
        paymentMethods[0] ||
        null;
      setSelectedMethod(defaultMethod);
      setAmountInput(totalAmount.toFixed(2));
      setTenderedInput(totalAmount.toFixed(2));
    }
  }, [open, totalAmount, paymentMethods]);

  useEffect(() => {
    if (!open) return;
    setAmountInput(remaining.toFixed(2));
    setTenderedInput(remaining.toFixed(2));
  }, [remaining, open]);

  const buildDisplayItems = () =>
    cart.map((c) => ({
      productName: c.productName,
      quantity: c.quantity,
      unitPrice: c.unitPrice,
      lineTotal: c.unitPrice * c.quantity,
      sweetLevel: c.sweetLevel,
      iceLevel: c.iceLevel,
      note: c.note,
    }));

  const pushToCustomerMonitor = async (
    method: PaymentMethod,
    amountToLock: number,
  ) => {
    setError("");
    try {
      const res = await api.post("/customerdisplay/push", {
        mode: "payment",
        queueNumber,
        items: buildDisplayItems(),
        subtotal,
        discount,
        totalAmount,
        paidAmount: paidSoFar,
        remainingAmount: amountToLock,
        paymentMethodName: method.name,
        paymentMethodType: method.type,
        generatePromptPayQr: method.type === "promptpay",
        qrAmount: amountToLock,
        message:
          method.type === "promptpay"
            ? `กรุณาสแกน QR พร้อมเพย์เพื่อชำระเงิน (ล็อกยอด ${formatBaht(amountToLock)})`
            : `ชำระเงินผ่าน ${method.name} ยอด ${formatBaht(amountToLock)}`,
      });
      if (method.type === "promptpay") {
        setQrPayload(res.data.promptPayPayload || null);
        setQrAccountName(res.data.accountName || "");
        setQrFallbackImage(res.data.originalQrImageUrl || null);
        setQrLockedAmount(amountToLock);
      } else {
        setQrPayload(null);
        setQrFallbackImage(null);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "ไม่สามารถส่งข้อมูลไปจอฝั่งลูกค้าได้";
      setError(msg);
    }
  };

  // Auto-push PromptPay QR to customer monitor when PromptPay is selected and dialog opens
  useEffect(() => {
    if (open && selectedMethod && remaining > 0) {
      pushToCustomerMonitor(selectedMethod, Number(amountInput) || remaining);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedMethod?.id]);

  const handleAddSplitPayment = () => {
    if (!selectedMethod) return;
    const amt = Number(amountInput);
    if (isNaN(amt) || amt <= 0) {
      setError("กรุณาระบุยอดชำระให้ถูกต้อง");
      return;
    }
    if (amt > remaining + 0.01) {
      setError(`ยอดชำระเกินยอดคงเหลือ (${formatBaht(remaining)})`);
      return;
    }
    const tendered =
      selectedMethod.type === "cash" ? Number(tenderedInput) || amt : amt;
    if (selectedMethod.type === "cash" && tendered < amt) {
      setError("เงินสดที่รับมาน้อยกว่ายอดชำระ");
      return;
    }

    setEntries((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        paymentMethodId: selectedMethod.id,
        paymentMethodName: selectedMethod.name,
        paymentMethodType: selectedMethod.type,
        amount: Number(amt.toFixed(2)),
        tenderedAmount: tendered,
        referenceNo: referenceInput.trim() || undefined,
      },
    ]);
    setReferenceInput("");
    setError("");
  };

  const handleConfirmCheckout = async () => {
    setError("");
    let finalPayments = [...entries];

    // If user didn't click "Add split", use the currently selected method for the remaining amount
    if (remaining > 0.009) {
      if (!selectedMethod) {
        setError("กรุณาเลือกช่องทางการชำระเงิน");
        return;
      }
      const amt = Number(amountInput);
      if (isNaN(amt) || amt < remaining - 0.01) {
        setError(`ยอดชำระยังไม่ครบ ยังขาดอีก ${formatBaht(remaining)}`);
        return;
      }
      const tendered =
        selectedMethod.type === "cash"
          ? Number(tenderedInput) || remaining
          : remaining;
      if (selectedMethod.type === "cash" && tendered < remaining) {
        setError("เงินสดที่รับมาน้อยกว่ายอดที่ต้องชำระ");
        return;
      }
      finalPayments.push({
        id: "final",
        paymentMethodId: selectedMethod.id,
        paymentMethodName: selectedMethod.name,
        paymentMethodType: selectedMethod.type,
        amount: remaining,
        tenderedAmount: tendered,
        referenceNo: referenceInput.trim() || undefined,
      });
    }

    setSubmitting(true);
    try {
      const res = await api.post("/orders/checkout", {
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          sweetLevel: c.sweetLevel,
          iceLevel: c.iceLevel,
          note: c.note,
          extraPrice: c.extraPrice || 0,
        })),
        payments: finalPayments.map((p) => ({
          paymentMethodId: p.paymentMethodId,
          amount: p.amount,
          tenderedAmount: p.tenderedAmount,
          referenceNo: p.referenceNo,
        })),
        discount,
        note: orderNote || undefined,
      });
      onCompleted(res.data as CompletedReceipt);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "บันทึกการชำระเงินไม่สำเร็จ";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const cashChangePreview =
    selectedMethod?.type === "cash"
      ? Math.max(0, (Number(tenderedInput) || 0) - (Number(amountInput) || 0))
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
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          ชำระเงิน & ส่งแสดงผลที่จอฝั่งลูกค้า
        </Typography>
        <Chip label={`ยอดสุทธิ ${formatBaht(totalAmount)}`} color="primary" />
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
          {/* Left: Payment Methods & Inputs */}
          <Stack spacing={1}>
            <Typography variant="subtitle2">
              เลือกช่องทางการชำระเงิน (รองรับจ่ายแยกหลายช่องทาง)
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
              {paymentMethods.map((m) => (
                <Button
                  key={m.id}
                  variant={
                    selectedMethod?.id === m.id ? "contained" : "outlined"
                  }
                  color={m.type === "promptpay" ? "secondary" : "primary"}
                  onClick={() => setSelectedMethod(m)}
                  startIcon={
                    m.type === "promptpay" ? (
                      <QrCode2Icon fontSize="small" />
                    ) : undefined
                  }
                >
                  {m.name}
                </Button>
              ))}
            </Box>

            <Divider />

            <Box
              sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.5 }}
            >
              <TextField
                label="ยอดชำระช่องทางนี้ (บาท)"
                type="number"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                slotProps={{ htmlInput: { step: "0.01", min: 0 } }}
              />
              {selectedMethod?.type === "cash" ? (
                <TextField
                  label="รับเงินสดมา (บาท)"
                  type="number"
                  value={tenderedInput}
                  onChange={(e) => setTenderedInput(e.target.value)}
                  slotProps={{ htmlInput: { step: "1", min: 0 } }}
                />
              ) : (
                <TextField
                  label="เลขอ้างอิง / สลิป (ถ้ามี)"
                  value={referenceInput}
                  onChange={(e) => setReferenceInput(e.target.value)}
                />
              )}
            </Box>

            {selectedMethod?.type === "cash" && (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: "center", flexWrap: "wrap" }}
              >
                {[remaining, 100, 500, 1000].map((val, idx) => (
                  <Chip
                    key={idx}
                    label={idx === 0 ? `พอดี (${formatBaht(val)})` : `฿${val}`}
                    onClick={() => setTenderedInput(val.toFixed(2))}
                    variant="outlined"
                    color="primary"
                  />
                ))}
                <Typography
                  variant="body2"
                  color="success.main"
                  sx={{ fontWeight: 700, ml: "auto" }}
                >
                  เงินทอน: {formatBaht(cashChangePreview)}
                </Typography>
              </Stack>
            )}

            <Stack direction="row" spacing={0.5}>
              {selectedMethod && (
                <Button
                  variant="outlined"
                  color="secondary"
                  startIcon={<TvIcon />}
                  onClick={() =>
                    pushToCustomerMonitor(
                      selectedMethod,
                      Number(amountInput) || remaining,
                    )
                  }
                >
                  อัปเดตจอฝั่งลูกค้า
                </Button>
              )}
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={handleAddSplitPayment}
                disabled={remaining <= 0 || !selectedMethod}
              >
                เพิ่มรายการจ่ายแยก
              </Button>
            </Stack>

            {entries.length > 0 && (
              <Paper variant="outlined" sx={{ p: 1 }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 700 }}
                >
                  รายการชำระเงินที่เพิ่มไว้แล้ว (คงเหลือ {formatBaht(remaining)}
                  )
                </Typography>
                <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                  {entries.map((e) => (
                    <Box
                      key={e.id}
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="body2">
                        {e.paymentMethodName}:{" "}
                        <strong>{formatBaht(e.amount)}</strong>
                      </Typography>
                      <IconButton
                        color="error"
                        onClick={() =>
                          setEntries((prev) =>
                            prev.filter((x) => x.id !== e.id),
                          )
                        }
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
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
              bgcolor: "#FAFAFA",
              minHeight: 260,
            }}
          >
            {selectedMethod?.type === "promptpay" ? (
              <>
                <Chip
                  label="กำลังแสดงบนจอฝั่งลูกค้า "
                  color="success"
                  sx={{ mb: 1 }}
                />
                {qrPayload ? (
                  <Box
                    sx={{
                      p: 1,
                      bgcolor: "#fff",
                      borderRadius: 1,
                      border: "1px solid #ddd",
                    }}
                  >
                    <QRCodeSVG value={qrPayload} size={180} level="M" />
                  </Box>
                ) : qrFallbackImage ? (
                  <Box
                    component="img"
                    src={qrFallbackImage}
                    alt="PromptPay QR"
                    sx={{ width: 180, height: 180, objectFit: "contain" }}
                  />
                ) : (
                  <Alert severity="warning">
                    ยังไม่ได้ตั้งค่า QR พร้อมเพย์
                  </Alert>
                )}
                <Typography
                  variant="subtitle1"
                  color="primary"
                  sx={{ fontWeight: 700, mt: 1 }}
                >
                  ยอดล็อก:{" "}
                  {formatBaht(
                    qrLockedAmount || Number(amountInput) || remaining,
                  )}
                </Typography>
                {qrAccountName && (
                  <Typography variant="caption" color="text.secondary">
                    ชื่อบัญชี: {qrAccountName}
                  </Typography>
                )}
              </>
            ) : (
              <Stack
                spacing={0.5}
                sx={{ alignItems: "center", textAlign: "center" }}
              >
                <TvIcon color="primary" sx={{ fontSize: 44 }} />
                <Typography variant="subtitle2">
                  จอฝั่งลูกค้าแสดงยอดชำระ
                </Typography>
                <Typography
                  variant="h5"
                  color="primary"
                  sx={{ fontWeight: 700 }}
                >
                  {formatBaht(Number(amountInput) || remaining)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  ช่องทาง: {selectedMethod?.name || "-"}
                </Typography>
              </Stack>
            )}
          </Paper>
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 1 }}>
        <Button onClick={onClose} disabled={submitting}>
          ยกเลิก
        </Button>
        <Button
          variant="contained"
          color="success"
          startIcon={<CheckCircleIcon />}
          onClick={handleConfirmCheckout}
          disabled={submitting}
        >
          {submitting ? "กำลังบันทึก..." : "ยืนยันรับเงินสำเร็จ"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
