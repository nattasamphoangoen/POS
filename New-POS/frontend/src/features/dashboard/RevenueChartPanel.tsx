import React, { useState } from "react";
import {
  Box,
  Chip,
  Divider,
  FormControlLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatTHB } from "../../services/api";
import type { RevenuePeriodRow } from "../../types/pos.types";

export type ChartPeriodTab = "daily" | "hourly" | "monthly" | "yearly";

interface RevenueChartPanelProps {
  isOwner: boolean;
  periodTab: ChartPeriodTab;
  selectedYear: number;
  rows: RevenuePeriodRow[];
  onTabChange: (tab: ChartPeriodTab) => void;
  onYearChange: (year: number) => void;
  onRowClick: (row: RevenuePeriodRow) => void;
}

export const RevenueChartPanel: React.FC<RevenueChartPanelProps> = ({
  isOwner,
  periodTab,
  selectedYear,
  rows,
  onTabChange,
  onYearChange,
  onRowClick,
}) => {
  const [metric, setMetric] = useState<"revenue" | "orderCount">("revenue");
  const [showCompare, setShowCompare] = useState<boolean>(true);

  const curKey = metric === "revenue" ? "revenue" : "orderCount";
  const prevKey =
    metric === "revenue" ? "previousRevenue" : "previousOrderCount";

  return (
    <Paper sx={{ p: 1.25 }} elevation={1}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={0.75}
        sx={{
          alignItems: { md: "center" },
          justifyContent: "space-between",
          mb: 1,
        }}
      >
        <Tabs
          value={periodTab}
          onChange={(_, v) => onTabChange(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ minHeight: 34, "& .MuiTab-root": { minHeight: 34, py: 0.5 } }}
        >
          {isOwner && <Tab label="รายวัน" value="daily" />}
          <Tab label="รายชั่วโมง (Peak Hours)" value="hourly" />
          {isOwner && <Tab label="รายเดือน" value="monthly" />}
          {isOwner && <Tab label="รายปี" value="yearly" />}
        </Tabs>

        <Stack
          direction="row"
          spacing={0.5}
          sx={{ alignItems: "center", flexWrap: "wrap", gap: 0.5 }}
        >
          <Chip
            label="ยอดขาย (บาท)"
            color={metric === "revenue" ? "primary" : "default"}
            variant={metric === "revenue" ? "filled" : "outlined"}
            clickable
            onClick={() => setMetric("revenue")}
          />
          <Chip
            label="จำนวนออเดอร์"
            color={metric === "orderCount" ? "primary" : "default"}
            variant={metric === "orderCount" ? "filled" : "outlined"}
            clickable
            onClick={() => setMetric("orderCount")}
          />
          {periodTab !== "yearly" && (
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={showCompare}
                  onChange={(e) => setShowCompare(e.target.checked)}
                />
              }
              label={
                <Typography variant="caption">เทียบช่วงก่อนหน้า</Typography>
              }
              sx={{ ml: 0.5 }}
            />
          )}
          {periodTab === "monthly" && (
            <Select
              value={selectedYear}
              onChange={(e) => onYearChange(Number(e.target.value))}
              sx={{ minWidth: 96 }}
            >
              {[
                new Date().getFullYear(),
                new Date().getFullYear() - 1,
                new Date().getFullYear() - 2,
              ].map((y) => (
                <MenuItem key={y} value={y}>
                  ปี {y}
                </MenuItem>
              ))}
            </Select>
          )}
        </Stack>
      </Stack>

      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: "block", mb: 0.5 }}
      >
        คลิกที่แท่งกราฟหรือแถวในตารางเพื่อเปิดดูรายการออเดอร์ของวัน/ช่วงเวลานั้นได้ทันที
      </Typography>

      <Box sx={{ width: "100%", height: 260 }}>
        <ResponsiveContainer>
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" fontSize={11} />
            <YAxis fontSize={11} />
            <Tooltip
              formatter={(val: unknown, name: unknown) => [
                metric === "revenue"
                  ? `฿${formatTHB(Number(val))}`
                  : `${Number(val)} ออเดอร์`,
                String(name),
              ]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar
              dataKey={curKey}
              name={metric === "revenue" ? "ยอดขายช่วงนี้" : "ออเดอร์ช่วงนี้"}
              fill="#C67C4E"
              radius={[4, 4, 0, 0]}
              cursor="pointer"
              onClick={(data) => {
                if (data && data.payload)
                  onRowClick(data.payload as RevenuePeriodRow);
              }}
            />
            {showCompare && periodTab !== "yearly" && (
              <Bar
                dataKey={prevKey}
                name={
                  metric === "revenue" ? "ช่วงก่อนหน้า" : "ออเดอร์ช่วงก่อนหน้า"
                }
                fill="#D7CCC8"
                radius={[4, 4, 0, 0]}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </Box>

      <Divider sx={{ my: 1 }} />
      <TableContainer sx={{ maxHeight: 200 }}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>ช่วงเวลา</TableCell>
              <TableCell align="right">จำนวนออเดอร์</TableCell>
              <TableCell align="right">ยอดขาย (บาท)</TableCell>
              {periodTab !== "yearly" && (
                <TableCell align="right">ยอดขายช่วงก่อนหน้า</TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.period}
                hover
                onClick={() => onRowClick(row)}
                sx={{ cursor: "pointer" }}
              >
                <TableCell sx={{ fontWeight: 600 }}>{row.label}</TableCell>
                <TableCell align="right">{row.orderCount}</TableCell>
                <TableCell
                  align="right"
                  sx={{ fontWeight: 700, color: "primary.main" }}
                >
                  ฿{formatTHB(row.revenue)}
                </TableCell>
                {periodTab !== "yearly" && (
                  <TableCell align="right" sx={{ color: "text.secondary" }}>
                    ฿{formatTHB(row.previousRevenue || 0)}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
};
