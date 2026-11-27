import React, { useEffect, useState } from "react";
import {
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
import { api, formatTHB } from "../../services/api";
import { useAuth } from "../auth/AuthContext";
import type { OrderRecord } from "../../types/pos.types";

export const OrdersPage: React.FC = () => {
  const { hasRole } = useAuth();
  const canCancel = hasRole("superadmin", "admin2");
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const loadOrders = async () => {
    const res = await api.get<OrderRecord[]>("/orders?take=100");
    setOrders(res.data);
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleCancel = async (id: number) => {
    await api.put(`/orders/${id}/cancel`);
    await loadOrders();
  };

  return (
    <Stack spacing={1}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography variant="h6" color="primary">
          ประวัติออเดอร์ล่าสุด
        </Typography>
        <Button variant="outlined" onClick={loadOrders}>
          รีเฟรช
        </Button>
      </Box>

      <Paper sx={{ p: 1 }}>
        <Box sx={{ overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>เลขที่บิล</TableCell>
                <TableCell>วัน-เวลา</TableCell>
                <TableCell>พนักงาน</TableCell>
                <TableCell>รายการสินค้า</TableCell>
                <TableCell>ช่องทางชำระ</TableCell>
                <TableCell align="right">ยอดสุทธิ</TableCell>
                <TableCell>สถานะ</TableCell>
                {canCancel && <TableCell align="right">จัดการ</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.id}>
                  <TableCell sx={{ fontWeight: 600 }}>
                    {o.orderNumber}
                  </TableCell>
                  <TableCell>
                    {new Date(o.createdAt).toLocaleString("th-TH")}
                  </TableCell>
                  <TableCell>{o.staffName || "-"}</TableCell>
                  <TableCell>
                    {o.items.map((i, idx) => (
                      <Typography
                        key={idx}
                        variant="caption"
                        sx={{ display: "block" }}
                      >
                        {i.productName} × {i.quantity}
                      </Typography>
                    ))}
                  </TableCell>
                  <TableCell>
                    {o.payments.map((p, idx) => (
                      <Chip
                        key={idx}
                        label={`${p.paymentMethodName} ฿${formatTHB(p.amount)}`}
                        variant="outlined"
                        sx={{ mr: 0.5, mb: 0.25 }}
                      />
                    ))}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    ฿{formatTHB(o.totalAmount)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={
                        o.status === "Paid"
                          ? "ชำระแล้ว"
                          : o.status === "Cancelled"
                            ? "ยกเลิก"
                            : o.status
                      }
                      color={
                        o.status === "Paid"
                          ? "success"
                          : o.status === "Cancelled"
                            ? "error"
                            : "warning"
                      }
                    />
                  </TableCell>
                  {canCancel && (
                    <TableCell align="right">
                      {o.status === "Paid" && (
                        <Button
                          color="error"
                          variant="outlined"
                          onClick={() => handleCancel(o.id)}
                        >
                          ยกเลิกบิล
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Paper>
    </Stack>
  );
};
