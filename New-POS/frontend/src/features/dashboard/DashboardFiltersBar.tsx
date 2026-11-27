import React from "react";
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  Stack,
  TextField,
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import PrintIcon from "@mui/icons-material/Print";
import type { Category, PaymentMethod, Product } from "../../types/pos.types";

export type DatePreset = "today" | "7d" | "month" | "year" | "custom";

export interface DashboardFilterState {
  preset: DatePreset;
  from: string;
  to: string;
  categoryId: number;
  productId: number;
  paymentMethodId: number;
}

interface DashboardFiltersBarProps {
  isOwner: boolean;
  filters: DashboardFilterState;
  categories: Category[];
  products: Product[];
  paymentMethods: PaymentMethod[];
  onPresetChange: (preset: DatePreset) => void;
  onChange: (patch: Partial<DashboardFilterState>) => void;
  onExportCsv: () => void;
  onPrint: () => void;
}

const PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "วันนี้" },
  { id: "7d", label: "7 วันล่าสุด" },
  { id: "month", label: "เดือนนี้" },
  { id: "year", label: "ปีนี้" },
  { id: "custom", label: "กำหนดเอง" },
];

export const DashboardFiltersBar: React.FC<DashboardFiltersBarProps> = ({
  isOwner,
  filters,
  categories,
  products,
  paymentMethods,
  onPresetChange,
  onChange,
  onExportCsv,
  onPrint,
}) => {
  const filteredProducts =
    filters.categoryId > 0
      ? products.filter((p) => p.categoryId === filters.categoryId)
      : products;

  return (
    <Paper sx={{ p: 1 }} elevation={1}>
      <Stack spacing={0.75}>
        {/* Top Row: Date Presets & Export */}
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={0.5}
          sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}
        >
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 0.5,
              alignItems: "center",
            }}
          >
            {(isOwner ? PRESETS : PRESETS.slice(0, 1)).map((p) => (
              <Chip
                key={p.id}
                label={p.label}
                color={filters.preset === p.id ? "primary" : "default"}
                variant={filters.preset === p.id ? "filled" : "outlined"}
                clickable
                onClick={() => onPresetChange(p.id)}
              />
            ))}
          </Box>
          <Stack direction="row" spacing={0.5}>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={onExportCsv}
            >
              ส่งออก CSV
            </Button>
            <Button
              variant="outlined"
              color="secondary"
              startIcon={<PrintIcon />}
              onClick={onPrint}
            >
              พิมพ์รายงาน
            </Button>
          </Stack>
        </Stack>

        {/* Bottom Row: Date Range & Dimension Filters */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(5, 1fr)" },
            gap: 0.75,
          }}
        >
          {isOwner && (
            <>
              <TextField
                label="ตั้งแต่วันที่"
                type="date"
                value={filters.from}
                onChange={(e) =>
                  onChange({ preset: "custom", from: e.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="ถึงวันที่"
                type="date"
                value={filters.to}
                onChange={(e) =>
                  onChange({ preset: "custom", to: e.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </>
          )}
          <TextField
            select
            label="หมวดสินค้า"
            value={filters.categoryId}
            onChange={(e) =>
              onChange({ categoryId: Number(e.target.value), productId: 0 })
            }
          >
            <MenuItem value={0}>ทุกหมวดสินค้า</MenuItem>
            {categories.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="เมนูสินค้า"
            value={filters.productId}
            onChange={(e) => onChange({ productId: Number(e.target.value) })}
          >
            <MenuItem value={0}>ทุกเมนู</MenuItem>
            {filteredProducts.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="ช่องทางชำระเงิน"
            value={filters.paymentMethodId}
            onChange={(e) =>
              onChange({ paymentMethodId: Number(e.target.value) })
            }
          >
            <MenuItem value={0}>ทุกช่องทาง</MenuItem>
            {paymentMethods.map((m) => (
              <MenuItem key={m.id} value={m.id}>
                {m.name}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      </Stack>
    </Paper>
  );
};
