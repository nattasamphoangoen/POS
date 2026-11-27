import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/Delete";
import { api } from "../../services/api";
import type { PaymentMethod, PaymentMethodType } from "../../types/pos.types";

const METHOD_TYPES: { value: PaymentMethodType; label: string }[] = [
  { value: "promptpay", label: "PromptPay QR (ล็อกยอดอัตโนมัติ)" },
  { value: "cash", label: "เงินสด (คำนวณเงินทอน)" },
  { value: "card", label: "บัตรเครดิต / เดบิต" },
  { value: "ewallet", label: "E-Wallet (TrueMoney / LINE Pay / อื่นๆ)" },
  { value: "transfer", label: "โอนผ่านบัญชีธนาคาร" },
  { value: "other", label: "ช่องทางอื่นๆ (คูปอง / เดลิเวอรี่ / ฯลฯ)" },
];

export const PaymentMethodsPage: React.FC = () => {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    type: "ewallet" as PaymentMethodType,
    description: "",
    isActive: true,
    displayOrder: 10,
  });

  const loadData = async () => {
    const res = await api.get<PaymentMethod[]>(
      "/paymentmethods?includeInactive=true",
    );
    setMethods(res.data);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setError("");
    setForm({
      code: "",
      name: "",
      type: "ewallet",
      description: "",
      isActive: true,
      displayOrder: methods.length + 1,
    });
    setOpen(true);
  };

  const openEdit = (m: PaymentMethod) => {
    setEditing(m);
    setError("");
    setForm({
      code: m.code,
      name: m.name,
      type: m.type,
      description: m.description || "",
      isActive: m.isActive,
      displayOrder: m.displayOrder,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    setError("");
    try {
      if (editing) {
        await api.put(`/paymentmethods/${editing.id}`, form);
      } else {
        await api.post("/paymentmethods", form);
      }
      setOpen(false);
      await loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "บันทึกไม่สำเร็จ";
      setError(msg);
    }
  };

  const handleDelete = async (id: number) => {
    await api.delete(`/paymentmethods/${id}`);
    await loadData();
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
        <Box>
          <Typography variant="h6" color="primary">
            จัดการรูปแบบการชำระเงิน (เพิ่มได้ไม่จำกัด)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            รองรับเงินสด, PromptPay QR ล็อกยอด, บัตรเครดิต, E-Wallet, โอนบัญชี,
            Grab/LINE MAN หรือช่องทางกำหนดเอง
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreate}
        >
          เพิ่มช่องทางชำระเงิน
        </Button>
      </Box>

      <Paper sx={{ p: 1 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>รหัส</TableCell>
              <TableCell>ชื่อช่องทาง</TableCell>
              <TableCell>ประเภท</TableCell>
              <TableCell>รายละเอียด</TableCell>
              <TableCell>สถานะ</TableCell>
              <TableCell align="right">จัดการ</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {methods.map((m) => (
              <TableRow key={m.id}>
                <TableCell>{m.code}</TableCell>
                <TableCell>{m.name}</TableCell>
                <TableCell>
                  <Chip
                    label={m.type}
                    color={m.type === "promptpay" ? "secondary" : "default"}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>{m.description || "-"}</TableCell>
                <TableCell>
                  <Chip
                    label={m.isActive ? "เปิดใช้งาน" : "ปิด"}
                    color={m.isActive ? "success" : "default"}
                  />
                </TableCell>
                <TableCell align="right">
                  <IconButton size="small" onClick={() => openEdit(m)}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => handleDelete(m.id)}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ py: 1 }}>
          {editing ? "แก้ไขช่องทางชำระเงิน" : "เพิ่มช่องทางชำระเงินใหม่"}
        </DialogTitle>
        <DialogContent dividers>
          {error && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {error}
            </Alert>
          )}
          <Stack spacing={1} sx={{ mt: 0.5 }}>
            <TextField
              label="รหัส (เช่น SHOPEEPAY, GRAB)"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              disabled={!!editing}
              fullWidth
            />
            <TextField
              label="ชื่อแสดงผล"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              fullWidth
            />
            <TextField
              select
              label="ประเภทการทำงาน"
              value={form.type}
              onChange={(e) =>
                setForm({ ...form, type: e.target.value as PaymentMethodType })
              }
              fullWidth
            >
              {METHOD_TYPES.map((t) => (
                <MenuItem key={t.value} value={t.value}>
                  {t.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="คำอธิบาย"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              fullWidth
            />
            <Stack
              direction="row"
              sx={{ alignItems: "center", justifyContent: "space-between" }}
            >
              <Typography variant="body2">เปิดใช้งาน</Typography>
              <Switch
                checked={form.isActive}
                onChange={(e) =>
                  setForm({ ...form, isActive: e.target.checked })
                }
              />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>ยกเลิก</Button>
          <Button variant="contained" onClick={handleSave}>
            บันทึก
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};
