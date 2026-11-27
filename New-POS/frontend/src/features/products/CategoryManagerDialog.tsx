import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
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
import DeleteIcon from "@mui/icons-material/Delete";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { api } from "../../services/api";
import type { Category } from "../../types/pos.types";

interface CategoryManagerDialogProps {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export const CategoryManagerDialog: React.FC<CategoryManagerDialogProps> = ({
  open,
  onClose,
  onChanged,
}) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [newName, setNewName] = useState("");
  const [newOrder, setNewOrder] = useState("5");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editOrder, setEditOrder] = useState("1");
  const [info, setInfo] = useState("");

  const loadCategories = async () => {
    const res = await api.get<Category[]>(
      "/catalog/categories?includeInactive=true",
    );
    setCategories(res.data);
    setNewOrder(String(res.data.length + 1));
  };

  useEffect(() => {
    if (open) {
      setInfo("");
      setEditingId(null);
      loadCategories();
    }
  }, [open]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await api.post("/catalog/categories", {
      name: newName.trim(),
      displayOrder: Number(newOrder) || categories.length + 1,
      isActive: true,
    });
    setNewName("");
    setInfo("เพิ่มหมวดหมู่เรียบร้อยแล้ว");
    await loadCategories();
    onChanged();
  };

  const startEdit = (c: Category) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditOrder(String(c.displayOrder));
  };

  const saveEdit = async (c: Category) => {
    if (!editName.trim()) return;
    await api.put(`/catalog/categories/${c.id}`, {
      name: editName.trim(),
      displayOrder: Number(editOrder) || c.displayOrder,
      isActive: c.isActive,
    });
    setEditingId(null);
    setInfo("บันทึกการแก้ไขหมวดหมู่แล้ว");
    await loadCategories();
    onChanged();
  };

  const toggleActive = async (c: Category) => {
    await api.put(`/catalog/categories/${c.id}`, {
      name: c.name,
      displayOrder: c.displayOrder,
      isActive: !c.isActive,
    });
    await loadCategories();
    onChanged();
  };

  const handleDelete = async (id: number) => {
    const res = await api.delete(`/catalog/categories/${id}`);
    setInfo(res.data?.message || "ลบหมวดหมู่แล้ว");
    await loadCategories();
    onChanged();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ py: 1 }}>จัดการหมวดหมู่สินค้า</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.25}>
          {info && (
            <Alert severity="info" onClose={() => setInfo("")}>
              {info}
            </Alert>
          )}

          {/* Add new category form */}
          <Stack
            component="form"
            onSubmit={handleAdd}
            direction="row"
            spacing={0.5}
            sx={{ alignItems: "center" }}
          >
            <TextField
              label="ชื่อหมวดหมู่ใหม่ (เช่น กาแฟพิเศษ, ชาผลไม้, อาหารจานเดียว)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              sx={{ flexGrow: 1 }}
              required
            />
            <TextField
              label="ลำดับ"
              type="number"
              value={newOrder}
              onChange={(e) => setNewOrder(e.target.value)}
              sx={{ width: 76 }}
            />
            <Button type="submit" variant="contained" startIcon={<AddIcon />}>
              เพิ่ม
            </Button>
          </Stack>

          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ชื่อหมวดหมู่</TableCell>
                <TableCell align="center" sx={{ width: 70 }}>
                  ลำดับ
                </TableCell>
                <TableCell align="center" sx={{ width: 100 }}>
                  สถานะ
                </TableCell>
                <TableCell align="right" sx={{ width: 100 }}>
                  จัดการ
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {categories.map((c) => {
                const isEditing = editingId === c.id;
                return (
                  <TableRow key={c.id}>
                    <TableCell>
                      {isEditing ? (
                        <TextField
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          fullWidth
                        />
                      ) : (
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {c.name}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      {isEditing ? (
                        <TextField
                          type="number"
                          value={editOrder}
                          onChange={(e) => setEditOrder(e.target.value)}
                          sx={{ width: 60 }}
                        />
                      ) : (
                        c.displayOrder
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <Stack
                        direction="row"
                        spacing={0.25}
                        sx={{ alignItems: "center", justifyContent: "center" }}
                      >
                        <Switch
                          size="small"
                          checked={c.isActive}
                          onChange={() => toggleActive(c)}
                        />
                        <Chip
                          label={c.isActive ? "เปิด" : "ปิด"}
                          color={c.isActive ? "success" : "default"}
                        />
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      {isEditing ? (
                        <>
                          <IconButton
                            size="small"
                            color="success"
                            onClick={() => saveEdit(c)}
                          >
                            <CheckIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => setEditingId(null)}
                          >
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        </>
                      ) : (
                        <>
                          <IconButton size="small" onClick={() => startEdit(c)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDelete(c.id)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
      </DialogActions>
    </Dialog>
  );
};
