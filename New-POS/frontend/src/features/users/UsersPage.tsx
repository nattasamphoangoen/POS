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
import { api } from "../../services/api";
import { ROLE_LABELS } from "../auth/AuthContext";
import type { AuthUser, UserRole } from "../../types/pos.types";

const ROLES: UserRole[] = ["superadmin", "admin2", "admin1", "user"];

export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    username: "",
    password: "",
    fullName: "",
    role: "admin1" as UserRole,
    phone: "",
    isActive: true,
  });

  const loadUsers = async () => {
    const res = await api.get<AuthUser[]>("/users");
    setUsers(res.data);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setError("");
    setForm({
      username: "",
      password: "",
      fullName: "",
      role: "admin1",
      phone: "",
      isActive: true,
    });
    setOpen(true);
  };

  const openEdit = (u: AuthUser) => {
    setEditing(u);
    setError("");
    setForm({
      username: u.username,
      password: "",
      fullName: u.fullName,
      role: u.role,
      phone: u.phone || "",
      isActive: u.isActive ?? true,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    setError("");
    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, {
          fullName: form.fullName,
          role: form.role,
          phone: form.phone || null,
          isActive: form.isActive,
          newPassword: form.password || null,
        });
      } else {
        await api.post("/users", {
          username: form.username,
          password: form.password,
          fullName: form.fullName,
          role: form.role,
          phone: form.phone || null,
        });
      }
      setOpen(false);
      await loadUsers();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "บันทึกไม่สำเร็จ";
      setError(msg);
    }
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
          จัดการผู้ใช้งานและสิทธิ์ (เฉพาะเจ้าของร้าน)
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreate}
        >
          เพิ่มผู้ใช้งาน
        </Button>
      </Box>

      <Paper sx={{ p: 1 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Username</TableCell>
              <TableCell>ชื่อ-นามสกุล</TableCell>
              <TableCell>สิทธิ์การใช้งาน</TableCell>
              <TableCell>เบอร์โทร</TableCell>
              <TableCell>สถานะ</TableCell>
              <TableCell align="right">จัดการ</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell sx={{ fontWeight: 600 }}>{u.username}</TableCell>
                <TableCell>{u.fullName}</TableCell>
                <TableCell>
                  <Chip
                    label={ROLE_LABELS[u.role]}
                    color={u.role === "superadmin" ? "primary" : "default"}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>{u.phone || "-"}</TableCell>
                <TableCell>
                  <Chip
                    label={u.isActive ? "ใช้งาน" : "ระงับ"}
                    color={u.isActive ? "success" : "error"}
                  />
                </TableCell>
                <TableCell align="right">
                  <IconButton size="small" onClick={() => openEdit(u)}>
                    <EditIcon fontSize="small" />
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
          {editing ? "แก้ไขผู้ใช้งาน" : "เพิ่มผู้ใช้งานใหม่"}
        </DialogTitle>
        <DialogContent dividers>
          {error && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {error}
            </Alert>
          )}
          <Stack spacing={1} sx={{ mt: 0.5 }}>
            <TextField
              label="Username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              disabled={!!editing}
              fullWidth
            />
            <TextField
              label={
                editing ? "รหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)" : "รหัสผ่าน"
              }
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              fullWidth
            />
            <TextField
              label="ชื่อ-นามสกุล"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              fullWidth
            />
            <TextField
              select
              label="สิทธิ์การใช้งาน"
              value={form.role}
              onChange={(e) =>
                setForm({ ...form, role: e.target.value as UserRole })
              }
              fullWidth
            >
              {ROLES.map((r) => (
                <MenuItem key={r} value={r}>
                  {ROLE_LABELS[r]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="เบอร์โทรศัพท์"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              fullWidth
            />
            {editing && (
              <Stack
                direction="row"
                sx={{ alignItems: "center", justifyContent: "space-between" }}
              >
                <Typography variant="body2">เปิดใช้งานบัญชี</Typography>
                <Switch
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                />
              </Stack>
            )}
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
