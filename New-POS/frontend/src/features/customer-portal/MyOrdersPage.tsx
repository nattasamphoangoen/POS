import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import TvIcon from "@mui/icons-material/Tv";
import { api, formatTHB } from "../../services/api";
import type { OrderRecord } from "../../types/pos.types";

export const MyOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  useEffect(() => {
    api
      .get<OrderRecord[]>("/orders/my")
      .then((res) => setOrders(res.data))
      .catch(() => {});
  }, []);

  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Typography variant="h6" color="primary">
          หน้าสำหรับลูกค้า (Customer Portal)
        </Typography>
        <Button
          variant="outlined"
          color="secondary"
          startIcon={<TvIcon />}
          onClick={() => window.open("/customer-display", "_blank")}
        >
          เปิดดูหน้าจอแสดงราคา / QR หน้าเคาน์เตอร์
        </Button>
      </Box>

      <Alert severity="info">
        ระบบขาย POS สำหรับพนักงานร้านเท่านั้น
        สำหรับลูกค้าสามารถดูประวัติใบเสร็จและหน้าจอแสดง QR ชำระเงินได้ที่นี่
      </Alert>

      <Paper sx={{ p: 1.5 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>
          ประวัติการสั่งซื้อของฉัน
        </Typography>
        {orders.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            ยังไม่มีประวัติการสั่งซื้อที่ผูกกับบัญชีนี้
          </Typography>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>เลขที่บิล</TableCell>
                <TableCell>วัน-เวลา</TableCell>
                <TableCell>รายการ</TableCell>
                <TableCell align="right">ยอดชำระ</TableCell>
                <TableCell>สถานะ</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>{o.orderNumber}</TableCell>
                  <TableCell>
                    {new Date(o.createdAt).toLocaleString("th-TH")}
                  </TableCell>
                  <TableCell>
                    {o.items
                      .map((i) => `${i.productName} ×${i.quantity}`)
                      .join(", ")}
                  </TableCell>
                  <TableCell align="right">
                    ฿{formatTHB(o.totalAmount)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={o.status}
                      color={o.status === "Paid" ? "success" : "default"}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Stack>
  );
};
