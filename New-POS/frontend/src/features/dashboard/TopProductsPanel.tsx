import React from "react";
import {
  Box,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import { formatTHB } from "../../services/api";
import type { ProductSoldRow } from "../../types/pos.types";

interface TopProductsPanelProps {
  products: ProductSoldRow[];
}

export const TopProductsPanel: React.FC<TopProductsPanelProps> = ({
  products,
}) => {
  const top5 = products.slice(0, 5);

  return (
    <Paper sx={{ p: 1.25 }} elevation={1}>
      <Stack
        direction="row"
        spacing={0.75}
        sx={{ alignItems: "center", mb: 1 }}
      >
        <EmojiEventsIcon color="secondary" />
        <Typography
          variant="subtitle1"
          color="primary"
          sx={{ fontWeight: 700 }}
        >
          เมนูขายดีและยอดนิยม (เรียงตามจำนวนแก้ว/ชิ้นที่ขายได้)
        </Typography>
      </Stack>

      {/* Top 5 Highlight Strip */}
      {top5.length > 0 && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 0.75,
            mb: 1.25,
          }}
        >
          {top5.map((item, idx) => (
            <Paper
              key={item.productId}
              variant="outlined"
              sx={{
                p: 0.75,
                bgcolor: idx === 0 ? "#FFF8E1" : "#FAF8F5",
                borderColor: idx === 0 ? "#FFB300" : "divider",
              }}
            >
              <Stack
                direction="row"
                sx={{
                  alignItems: "center",
                  justifyContent: "space-between",
                  mb: 0.25,
                }}
              >
                <Chip
                  label={`อันดับ #${idx + 1}`}
                  color={
                    idx === 0 ? "warning" : idx === 1 ? "secondary" : "default"
                  }
                  sx={{ fontWeight: 700 }}
                />
                <Typography
                  variant="caption"
                  color="primary"
                  sx={{ fontWeight: 700 }}
                >
                  {item.quantitySold} แก้ว/ชิ้น
                </Typography>
              </Stack>
              <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                {item.productName}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block" }}
              >
                {item.orderCount} ออเดอร์ • ฿{formatTHB(item.totalRevenue)}
              </Typography>
            </Paper>
          ))}
        </Box>
      )}

      {/* Detailed Popularity Table */}
      <TableContainer sx={{ maxHeight: 360 }}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: 52 }}>อันดับ</TableCell>
              <TableCell>เมนูสินค้า</TableCell>
              <TableCell align="right">จำนวนแก้ว/ชิ้น</TableCell>
              <TableCell align="right">จำนวนออเดอร์</TableCell>
              <TableCell align="right">ยอดขายรวม (บาท)</TableCell>
              <TableCell>ตัวเลือกยอดนิยม (ร้อน/เย็น/หวาน)</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  ยังไม่มีข้อมูลการขายในช่วงเวลานี้
                </TableCell>
              </TableRow>
            ) : (
              products.map((p, idx) => (
                <TableRow key={p.productId}>
                  <TableCell sx={{ fontWeight: 700 }}>#{idx + 1}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {p.productName}
                    </Typography>
                    {p.categoryName && (
                      <Typography variant="caption" color="text.secondary">
                        {p.categoryName}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontWeight: 700, color: "primary.main" }}
                  >
                    {p.quantitySold}
                  </TableCell>
                  <TableCell align="right">{p.orderCount}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    ฿{formatTHB(p.totalRevenue)}
                  </TableCell>
                  <TableCell>
                    {p.topOptions && p.topOptions.length > 0 ? (
                      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                        {p.topOptions.map((opt, oi) => (
                          <Chip key={oi} label={opt} variant="outlined" />
                        ))}
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        -
                      </Typography>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
};
