import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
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
import CategoryIcon from "@mui/icons-material/Category";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/Delete";
import { api, formatTHB } from "../../services/api";
import type {
  Category,
  Product,
  ProductOptionGroup,
} from "../../types/pos.types";
import { ProductOptionsEditor } from "./ProductOptionsEditor";
import { CategoryManagerDialog } from "./CategoryManagerDialog";

function parseOptionGroups(json?: string | null): ProductOptionGroup[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const ProductsPage: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    categoryId: 0,
    name: "",
    description: "",
    price: "",
    isAvailable: true,
  });
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([]);

  const loadData = async () => {
    const [catRes, prodRes] = await Promise.all([
      api.get<Category[]>("/catalog/categories"),
      api.get<Product[]>("/catalog/products?includeUnavailable=true"),
    ]);
    setCategories(catRes.data);
    setProducts(prodRes.data);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      categoryId: categories[0]?.id || 0,
      name: "",
      description: "",
      price: "65",
      isAvailable: true,
    });
    setOptionGroups([]);
    setOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      categoryId: p.categoryId,
      name: p.name,
      description: p.description || "",
      price: String(p.price),
      isAvailable: p.isAvailable,
    });
    setOptionGroups(parseOptionGroups(p.optionsJson));
    setOpen(true);
  };

  const handleSave = async () => {
    const cleanedGroups = optionGroups
      .map((g) => ({
        ...g,
        name: g.name.trim(),
        disabledWhen:
          g.disabledWhen && g.disabledWhen.length > 0
            ? g.disabledWhen
            : undefined,
        choices: g.choices
          .filter((c) => c.label.trim().length > 0)
          .map((c) => ({
            label: c.label.trim(),
            priceDelta: Math.max(0, Number(c.priceDelta) || 0),
            isDefault: c.isDefault ? true : undefined,
            disabledWhen:
              c.disabledWhen && c.disabledWhen.length > 0
                ? c.disabledWhen
                : undefined,
          })),
      }))
      .filter((g) => g.name.length > 0 && g.choices.length > 0);

    const payload = {
      categoryId: Number(form.categoryId),
      name: form.name,
      description: form.description || null,
      price: Number(form.price) || 0,
      optionsJson:
        cleanedGroups.length > 0 ? JSON.stringify(cleanedGroups) : null,
      isAvailable: form.isAvailable,
    };
    if (editing) {
      await api.put(`/catalog/products/${editing.id}`, payload);
    } else {
      await api.post("/catalog/products", payload);
    }
    setOpen(false);
    await loadData();
  };

  const handleDelete = async (id: number) => {
    await api.delete(`/catalog/products/${id}`);
    await loadData();
  };

  return (
    <Stack spacing={1}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 0.5,
        }}
      >
        <Typography variant="h6" color="primary">
          จัดการเมนูสินค้า & ตัวเลือกประจำเมนู
        </Typography>
        <Stack direction="row" spacing={0.5}>
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<CategoryIcon />}
            onClick={() => setCatManagerOpen(true)}
          >
            จัดการหมวดหมู่
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openCreate}
          >
            เพิ่มเมนูใหม่
          </Button>
        </Stack>
      </Box>

      <Paper sx={{ p: 1 }}>
        <Box sx={{ overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ชื่อเมนู</TableCell>
                <TableCell>หมวดหมู่</TableCell>
                <TableCell>ตัวเลือกที่กำหนดไว้</TableCell>
                <TableCell align="right">ราคา (บาท)</TableCell>
                <TableCell>สถานะ</TableCell>
                <TableCell align="right">จัดการ</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {products.map((p) => {
                const groups = parseOptionGroups(p.optionsJson);
                return (
                  <TableRow key={p.id}>
                    <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                    <TableCell>{p.categoryName}</TableCell>
                    <TableCell>
                      {groups.length > 0 ? (
                        <Box
                          sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}
                        >
                          {groups.map((g, idx) => (
                            <Chip
                              key={idx}
                              label={`${g.name} (${g.choices.length})`}
                              variant="outlined"
                              color="primary"
                            />
                          ))}
                        </Box>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          ค่าเริ่มต้นตามหมวดหมู่
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">฿{formatTHB(p.price)}</TableCell>
                    <TableCell>
                      <Chip
                        label={p.isAvailable ? "พร้อมขาย" : "ปิดชั่วคราว"}
                        color={p.isAvailable ? "success" : "default"}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => openEdit(p)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(p.id)}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      </Paper>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ py: 1 }}>
          {editing ? "แก้ไขเมนูสินค้า" : "เพิ่มเมนูสินค้าใหม่"}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1} sx={{ mt: 0.5 }}>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1.2fr 1fr" },
                gap: 1,
              }}
            >
              <TextField
                select
                label="หมวดหมู่"
                value={form.categoryId}
                onChange={(e) =>
                  setForm({ ...form, categoryId: Number(e.target.value) })
                }
                fullWidth
              >
                {categories.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="ราคาเริ่มต้น (บาท)"
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                fullWidth
              />
            </Box>
            <TextField
              label="ชื่อสินค้า"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              fullWidth
            />
            <TextField
              label="รายละเอียด"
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
              <Typography variant="body2">เปิดขาย</Typography>
              <Switch
                checked={form.isAvailable}
                onChange={(e) =>
                  setForm({ ...form, isAvailable: e.target.checked })
                }
              />
            </Stack>

            <Divider sx={{ my: 0.5 }} />
            <ProductOptionsEditor
              groups={optionGroups}
              onChange={setOptionGroups}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>ยกเลิก</Button>
          <Button variant="contained" onClick={handleSave}>
            บันทึก
          </Button>
        </DialogActions>
      </Dialog>
      <CategoryManagerDialog
        open={catManagerOpen}
        onClose={() => setCatManagerOpen(false)}
        onChanged={loadData}
      />
    </Stack>
  );
};
