import React from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { formatTHB } from "../../services/api";
import type { OrderRecord } from "../../types/pos.types";

interface OrdersDrilldownDialogProps {
  open: boolean;
  title: string;
  loading: boolean;
  orders: OrderRecord[];
  onClose: () => void;
}

export const OrdersDrilldownDialog: React.FC<OrdersDrilldownDialogProps> = ({
  open,
  title,
  loading,
  orders,
  onClose,
}) => {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ py: 1 }}>
        รายการออเดอร์: {title} ({orders.length} บิล)
      </DialogTitle>
      <DialogContent dividers sx={{ p: 1 }}>
        {loading ? (
          <Box sx={{ py: 4, textAlign: "center" }}>
            <CircularProgress size={28} />
          </Box>
        ) : orders.length === 0 ? (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ py: 4, textAlign: "center" }}
          >
            ไม่พบรายการออเดอร์ในช่วงเวลานี้
          </Typography>
        ) : (
          <Box sx={{ overflowX: "auto" }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>เวลา</TableCell>
                  <TableCell>เลขที่บิล</TableCell>
                  <TableCell>รายการสินค้า</TableCell>
                  <TableCell align="center">จำนวน</TableCell>
                  <TableCell>ช่องทางชำระเงิน</TableCell>
                  <TableCell align="right">ยอดรวม</TableCell>
                  <TableCell>สถานะ</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {orders.map((o) => {
                  const totalQty = o.items.reduce((s, i) => s + i.quantity, 0);
                  return (
                    <TableRow key={o.id}>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {new Date(o.createdAt).toLocaleString("th-TH", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                        {o.orderNumber}
                      </TableCell>
                      <TableCell>
                        {o.items.map((item, idx) => {
                          const opts = [
                            item.iceLevel,
                            item.sweetLevel,
                            item.note,
                          ]
                            .filter(Boolean)
                            .join(" • ");
                          return (
                            <Box key={idx} sx={{ mb: 0.25 }}>
                              <Typography
                                variant="caption"
                                sx={{ fontWeight: 600 }}
                              >
                                {item.productName} × {item.quantity}
                              </Typography>
                              {opts && (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ ml: 0.5 }}
                                >
                                  ({opts})
                                </Typography>
                              )}
                            </Box>
                          );
                        })}
                      </TableCell>
                      <TableCell align="center">{totalQty}</TableCell>
                      <TableCell>
                        {o.payments.map((p, idx) => (
                          <Chip
                            key={idx}
                            label={p.paymentMethodName}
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
                          color={o.status === "Paid" ? "success" : "error"}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
      </DialogActions>
    </Dialog>
  );
};
