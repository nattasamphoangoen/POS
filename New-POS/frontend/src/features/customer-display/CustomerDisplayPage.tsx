import React, { useEffect, useState } from "react";
import * as signalR from "@microsoft/signalr";
import {
  Box,
  Chip,
  Divider,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import CoffeeIcon from "@mui/icons-material/Coffee";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircle";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import LockIcon from "@mui/icons-material/Lock";
import { QRCodeSVG } from "qrcode.react";
import { api, API_BASE_URL, formatBaht } from "../../services/api";
import type { CustomerDisplayState } from "../../types/pos.types";

export const CustomerDisplayPage: React.FC = () => {
  const [state, setState] = useState<CustomerDisplayState | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Load initial state immediately
    api
      .get<CustomerDisplayState>("/customerdisplay/state")
      .then((res) => setState(res.data))
      .catch(() => {});

    // Connect to SignalR hub for real-time updates
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/customer-display`)
      .withAutomaticReconnect()
      .build();

    connection.on("DisplayUpdated", (nextState: CustomerDisplayState) => {
      setState(nextState);
    });

    connection.onreconnected(() => setConnected(true));
    connection.onclose(() => setConnected(false));

    connection
      .start()
      .then(() => setConnected(true))
      .catch(() => setConnected(false));

    return () => {
      connection.stop();
    };
  }, []);

  const mode = state?.mode || "idle";

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#2C1B18",
        color: "#fff",
        p: 2,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header Bar */}
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.5 }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <CoffeeIcon sx={{ fontSize: 34, color: "#FAAB7B" }} />
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              coT Coffee Shop
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "rgba(255,255,255,0.75)" }}
            >
              หน้าจอแสดงรายการและชำระเงินสำหรับลูกค้า (Customer Counter Display)
            </Typography>
          </Box>
        </Stack>
        <Chip
          label={connected ? "เชื่อมต่อเรียลไทม์แล้ว" : "กำลังเชื่อมต่อ..."}
          color={connected ? "success" : "warning"}
        />
      </Stack>

      {/* Main Content */}
      {mode === "idle" && (
        <Paper
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: "#3E2723",
            color: "#fff",
            p: 4,
            textAlign: "center",
          }}
        >
          <CoffeeIcon sx={{ fontSize: 96, color: "#FAAB7B", mb: 2 }} />
          <Typography variant="h3" gutterBottom sx={{ fontWeight: 700 }}>
            ยินดีต้อนรับสู่ coT Coffee
          </Typography>
          <Typography variant="h6" sx={{ color: "rgba(255,255,255,0.8)" }}>
            พร้อมรับออเดอร์และรองรับการสแกนจ่าย PromptPay QR ล็อกยอดอัตโนมัติ
          </Typography>
        </Paper>
      )}

      {(mode === "cart" || mode === "payment") && state && (
        <Box
          sx={{
            flexGrow: 1,
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1.15fr 1fr" },
            gap: 2,
          }}
        >
          {/* Left: Order Items */}
          <Paper sx={{ p: 2, display: "flex", flexDirection: "column" }}>
            <Stack
              direction="row"
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                mb: 1,
              }}
            >
              <Typography variant="h6" color="primary" sx={{ fontWeight: 700 }}>
                รายการสั่งซื้อของคุณ
              </Typography>
              {state.queueNumber && (
                <Chip
                  label={`คิวของคุณ: ${state.queueNumber}`}
                  color="secondary"
                  sx={{ fontSize: "1.1rem", fontWeight: 800, py: 2, px: 1 }}
                />
              )}
            </Stack>
            <Box sx={{ flexGrow: 1, overflowY: "auto" }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>รายการ</TableCell>
                    <TableCell align="center">จำนวน</TableCell>
                    <TableCell align="right">ราคา</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {state.items.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <Typography variant="body1" sx={{ fontWeight: 600 }}>
                          {item.productName}
                        </Typography>
                        {(item.sweetLevel || item.iceLevel) && (
                          <Typography variant="caption" color="text.secondary">
                            {[item.sweetLevel, item.iceLevel]
                              .filter(Boolean)
                              .join(" • ")}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">x{item.quantity}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatBaht(item.lineTotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>

            <Divider sx={{ my: 1.5 }} />
            <Stack spacing={0.5}>
              <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                <Typography color="text.secondary">ยอดรวมย่อย</Typography>
                <Typography>{formatBaht(state.subtotal)}</Typography>
              </Stack>
              {state.discount > 0 && (
                <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                  <Typography color="error">ส่วนลด</Typography>
                  <Typography color="error">
                    -{formatBaht(state.discount)}
                  </Typography>
                </Stack>
              )}
              <Stack
                direction="row"
                sx={{ alignItems: "center", justifyContent: "space-between" }}
              >
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  ยอดสุทธิ
                </Typography>
                <Typography
                  variant="h4"
                  color="primary"
                  sx={{ fontWeight: 700 }}
                >
                  {formatBaht(state.totalAmount)}
                </Typography>
              </Stack>
            </Stack>
          </Paper>

          {/* Right: Payment / Amount-Locked PromptPay QR */}
          <Paper
            sx={{
              p: 2.5,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
            }}
          >
            {mode === "payment" && state.paymentMethodType === "promptpay" ? (
              <>
                <Box
                  sx={{
                    bgcolor: "#113566",
                    color: "#fff",
                    px: 2.5,
                    py: 0.75,
                    borderRadius: 1.5,
                    mb: 1.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                  }}
                >
                  <QrCodeScannerIcon />
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Thai QR Payment • พร้อมเพย์
                  </Typography>
                </Box>

                <Chip
                  icon={<LockIcon />}
                  label="ล็อกยอดเงินอัตโนมัติ (ไม่สามารถแก้ไขยอดได้)"
                  color="success"
                  sx={{ mb: 1.5, fontWeight: 700 }}
                />

                {state.promptPayPayload ? (
                  <Box
                    sx={{
                      p: 2,
                      bgcolor: "#fff",
                      borderRadius: 2,
                      border: "3px solid #113566",
                      boxShadow: 2,
                    }}
                  >
                    <QRCodeSVG
                      value={state.promptPayPayload}
                      size={260}
                      level="M"
                    />
                  </Box>
                ) : state.originalQrImageUrl ? (
                  <Box
                    component="img"
                    src={state.originalQrImageUrl}
                    alt="PromptPay QR"
                    sx={{ width: 260, height: 260, objectFit: "contain" }}
                  />
                ) : null}

                <Typography
                  variant="h3"
                  color="primary"
                  sx={{ fontWeight: 800, mt: 2 }}
                >
                  {formatBaht(state.remainingAmount || state.totalAmount)}
                </Typography>

                {state.accountName && (
                  <Typography
                    variant="subtitle1"
                    color="text.secondary"
                    sx={{ mt: 0.5 }}
                  >
                    บัญชีผู้รับเงิน: <strong>{state.accountName}</strong>
                  </Typography>
                )}

                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 1 }}
                >
                  สแกนได้ทุกแอปธนาคารในประเทศไทย (Mobile Banking)
                </Typography>
              </>
            ) : mode === "payment" ? (
              <Stack spacing={1.5} sx={{ alignItems: "center" }}>
                <Chip
                  label={state.paymentMethodName || "ชำระเงิน"}
                  color="secondary"
                />
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  ยอดที่ต้องชำระ
                </Typography>
                <Typography
                  variant="h2"
                  color="primary"
                  sx={{ fontWeight: 800 }}
                >
                  {formatBaht(state.remainingAmount || state.totalAmount)}
                </Typography>
                {state.message && (
                  <Typography variant="body1" color="text.secondary">
                    {state.message}
                  </Typography>
                )}
              </Stack>
            ) : (
              <Stack spacing={1.5} sx={{ alignItems: "center" }}>
                <CoffeeIcon sx={{ fontSize: 72, color: "primary.main" }} />
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  กำลังบันทึกรายการสั่งซื้อ...
                </Typography>
                <Typography
                  variant="h3"
                  color="primary"
                  sx={{ fontWeight: 800 }}
                >
                  {formatBaht(state.totalAmount)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  กรุณาตรวจสอบรายการทางด้านซ้ายก่อนชำระเงิน
                </Typography>
              </Stack>
            )}
          </Paper>
        </Box>
      )}

      {mode === "paid" && state && (
        <Paper
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            p: 4,
            textAlign: "center",
          }}
        >
          <CheckCircleOutlineIcon
            color="success"
            sx={{ fontSize: 100, mb: 1.5 }}
          />
          <Typography
            variant="h3"
            color="success.main"
            gutterBottom
            sx={{ fontWeight: 800 }}
          >
            ชำระเงินสำเร็จ!
          </Typography>
          {state.queueNumber && (
            <Chip
              label={`หมายเลขคิวของคุณ: ${state.queueNumber}`}
              color="primary"
              sx={{
                fontSize: "1.75rem",
                fontWeight: 800,
                py: 3,
                px: 2.5,
                my: 1,
              }}
            />
          )}
          <Typography variant="h6" color="text.secondary" gutterBottom>
            เลขที่ออเดอร์: {state.orderNumber} • ชำระผ่าน:{" "}
            {state.paymentMethodName}
          </Typography>
          <Typography
            variant="h4"
            color="primary"
            sx={{ fontWeight: 700, mt: 1 }}
          >
            ยอดชำระ {formatBaht(state.totalAmount)}
          </Typography>
          {!!state.changeAmount && state.changeAmount > 0 && (
            <Chip
              label={`เงินทอน ${formatBaht(state.changeAmount)}`}
              color="warning"
              sx={{
                mt: 2,
                fontSize: "1.25rem",
                py: 2.5,
                px: 2,
                fontWeight: 700,
              }}
            />
          )}
          <Typography variant="h6" color="text.secondary" sx={{ mt: 3 }}>
            ขอบคุณที่ใช้บริการ coT Coffee ค่ะ/ครับ
          </Typography>
        </Paper>
      )}
    </Box>
  );
};
