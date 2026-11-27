import React, { useCallback, useEffect, useState } from "react";
import {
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
import { api, formatTHB } from "../../services/api";
import { useAuth } from "../auth/AuthContext";
import type {
  Category,
  OrderRecord,
  PaymentMethod,
  PaymentSummaryRow,
  Product,
  ProductSoldRow,
  ReportOverview,
  RevenuePeriodRow,
} from "../../types/pos.types";
import {
  DashboardFiltersBar,
  type DashboardFilterState,
  type DatePreset,
} from "./DashboardFiltersBar";
import { DashboardKpiGrid } from "./DashboardKpiGrid";
import { RevenueChartPanel, type ChartPeriodTab } from "./RevenueChartPanel";
import { TopProductsPanel } from "./TopProductsPanel";
import { OrdersDrilldownDialog } from "./OrdersDrilldownDialog";

function toDateInput(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getPresetDates(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const today = toDateInput(now);
  if (preset === "today") return { from: today, to: today };
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { from: toDateInput(start), to: today };
  }
  if (preset === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: toDateInput(start), to: today };
  }
  if (preset === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    return { from: toDateInput(start), to: today };
  }
  return { from: today, to: today };
}

export const DashboardPage: React.FC = () => {
  const { hasRole } = useAuth();
  const isOwner = hasRole("superadmin");

  const initialDates = getPresetDates(isOwner ? "7d" : "today");
  const [filters, setFilters] = useState<DashboardFilterState>({
    preset: isOwner ? "7d" : "today",
    from: initialDates.from,
    to: initialDates.to,
    categoryId: 0,
    productId: 0,
    paymentMethodId: 0,
  });

  // Filter reference lists
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);

  // Report data
  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [payments, setPayments] = useState<PaymentSummaryRow[]>([]);
  const [productsSold, setProductsSold] = useState<ProductSoldRow[]>([]);
  const [periodTab, setPeriodTab] = useState<ChartPeriodTab>(
    isOwner ? "daily" : "hourly",
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [revenueRows, setRevenueRows] = useState<RevenuePeriodRow[]>([]);

  // Drill-down orders modal
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillTitle, setDrillTitle] = useState("");
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillOrders, setDrillOrders] = useState<OrderRecord[]>([]);

  useEffect(() => {
    Promise.all([
      api.get<Category[]>("/catalog/categories"),
      api.get<Product[]>("/catalog/products?includeUnavailable=true"),
      api.get<PaymentMethod[]>("/paymentmethods?includeInactive=true"),
    ])
      .then(([catRes, prodRes, pmRes]) => {
        setCategories(catRes.data);
        setProducts(prodRes.data);
        setPaymentMethods(pmRes.data);
      })
      .catch(() => {});
  }, []);

  const buildFilterQuery = useCallback(
    (override?: { from?: string; to?: string; hour?: number }) => {
      const params = new URLSearchParams();
      const fromVal = override?.from ?? filters.from;
      const toVal = override?.to ?? filters.to;
      if (fromVal) params.set("from", fromVal);
      if (toVal) params.set("to", toVal);
      if (override?.hour !== undefined)
        params.set("hour", String(override.hour));
      if (filters.categoryId > 0)
        params.set("categoryId", String(filters.categoryId));
      if (filters.productId > 0)
        params.set("productId", String(filters.productId));
      if (filters.paymentMethodId > 0)
        params.set("paymentMethodId", String(filters.paymentMethodId));
      return params.toString();
    },
    [filters],
  );

  // Load KPI overview, payment breakdown, and top products whenever filters change
  useEffect(() => {
    const qs = buildFilterQuery();
    Promise.all([
      api.get<ReportOverview>(`/reports/overview?${qs}`),
      api.get<PaymentSummaryRow[]>(`/reports/payments?${qs}`),
      api.get<ProductSoldRow[]>(`/reports/products-sold?${qs}`),
    ])
      .then(([ovRes, payRes, prodRes]) => {
        setOverview(ovRes.data);
        setPayments(payRes.data);
        setProductsSold(prodRes.data);
      })
      .catch(() => {});
  }, [buildFilterQuery]);

  // Load chart series
  useEffect(() => {
    const qs = buildFilterQuery();
    const loadSeries = async () => {
      if (periodTab === "hourly") {
        const res = await api.get<RevenuePeriodRow[]>(
          `/reports/revenue/hourly?${qs}`,
        );
        setRevenueRows(res.data);
      } else if (periodTab === "daily" && isOwner) {
        const res = await api.get<RevenuePeriodRow[]>(
          `/reports/revenue/daily?${qs}`,
        );
        setRevenueRows(res.data);
      } else if (periodTab === "monthly" && isOwner) {
        const res = await api.get<RevenuePeriodRow[]>(
          `/reports/revenue/monthly?year=${selectedYear}&${qs}`,
        );
        setRevenueRows(res.data);
      } else if (periodTab === "yearly" && isOwner) {
        const res = await api.get<RevenuePeriodRow[]>(
          `/reports/revenue/yearly?${qs}`,
        );
        setRevenueRows(res.data);
      }
    };
    loadSeries().catch(() => {});
  }, [isOwner, periodTab, selectedYear, buildFilterQuery]);

  const handlePresetChange = (preset: DatePreset) => {
    if (preset === "custom") {
      setFilters((f) => ({ ...f, preset: "custom" }));
      return;
    }
    const { from, to } = getPresetDates(preset);
    setFilters((f) => ({ ...f, preset, from, to }));
    if (preset === "today") setPeriodTab("hourly");
    else if (isOwner) setPeriodTab("daily");
  };

  const openDrilldown = async (
    title: string,
    override?: { from?: string; to?: string; hour?: number },
  ) => {
    setDrillTitle(title);
    setDrillOpen(true);
    setDrillLoading(true);
    try {
      const qs = buildFilterQuery(override);
      const res = await api.get<OrderRecord[]>(
        `/reports/orders-drilldown?${qs}`,
      );
      setDrillOrders(res.data);
    } catch {
      setDrillOrders([]);
    } finally {
      setDrillLoading(false);
    }
  };

  const handleChartRowClick = (row: RevenuePeriodRow) => {
    if (periodTab === "daily") {
      openDrilldown(`วันที่ ${row.period}`, {
        from: row.period,
        to: row.period,
      });
    } else if (periodTab === "hourly" && row.hour !== undefined) {
      openDrilldown(`ช่วงเวลา ${row.label} (${filters.from} - ${filters.to})`, {
        hour: row.hour,
      });
    } else if (periodTab === "monthly") {
      const [yStr, mStr] = row.period.split("-");
      const y = Number(yStr);
      const m = Number(mStr);
      const lastDay = new Date(y, m, 0).getDate();
      openDrilldown(row.label, {
        from: `${y}-${String(m).padStart(2, "0")}-01`,
        to: `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
      });
    } else if (periodTab === "yearly") {
      openDrilldown(row.label, {
        from: `${row.period}-01-01`,
        to: `${row.period}-12-31`,
      });
    }
  };

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push("รายงานสรุปยอดขาย coT Coffee POS");
    lines.push(`ช่วงวันที่,${filters.from} ถึง ${filters.to}`);
    if (overview) {
      lines.push(`ยอดขายช่วงที่เลือก,${overview.periodRevenue}`);
      lines.push(`จำนวนออเดอร์,${overview.periodOrders}`);
      lines.push(`จำนวนแก้ว/ชิ้น,${overview.periodItemsSold}`);
      lines.push(`ยอดเฉลี่ยต่อออเดอร์,${overview.periodAverageOrderValue}`);
      lines.push(`ส่วนลดรวม,${overview.periodDiscount}`);
      lines.push(`ออเดอร์ยกเลิก,${overview.cancelledOrdersCount}`);
    }
    lines.push("");
    lines.push("เมนูขายดีและยอดนิยม");
    lines.push(
      "อันดับ,ชื่อเมนู,หมวดหมู่,จำนวนแก้ว/ชิ้น,จำนวนออเดอร์,ยอดขายรวม,ตัวเลือกยอดนิยม",
    );
    productsSold.forEach((p, idx) => {
      const opts = (p.topOptions || []).join(" | ").replace(/,/g, " ");
      lines.push(
        `${idx + 1},"${p.productName}","${p.categoryName || ""}",${p.quantitySold},${p.orderCount},${p.totalRevenue},"${opts}"`,
      );
    });
    lines.push("");
    lines.push("สรุปตามช่องทางการชำระเงิน");
    lines.push("ช่องทางชำระเงิน,จำนวนรายการ,ยอดรวม");
    payments.forEach((pm) => {
      lines.push(`"${pm.methodName}",${pm.transactionCount},${pm.totalAmount}`);
    });

    // UTF-8 BOM so Thai text opens properly in Microsoft Excel
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coT-Coffee-Report-${filters.from}-to-${filters.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPaymentsAmount = payments.reduce(
    (sum, p) => sum + p.totalAmount,
    0,
  );

  return (
    <Stack spacing={1}>
      <Stack
        direction="row"
        sx={{
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 0.5,
        }}
      >
        <Typography variant="h6" color="primary">
          {isOwner
            ? "แดชบอร์ดสรุปรายได้ & วิเคราะห์ยอดขาย (เจ้าของร้าน)"
            : "สรุปยอดขายประจำวัน (ผู้จัดการร้าน)"}
        </Typography>
        <Chip
          label={
            isOwner
              ? "วิเคราะห์ครบทุกช่วงเวลา • เปรียบเทียบ • ส่งออกรายงาน"
              : "มุมมองประจำวัน"
          }
          color="secondary"
        />
      </Stack>

      {/* 6. Filter Bar & Export */}
      <DashboardFiltersBar
        isOwner={isOwner}
        filters={filters}
        categories={categories}
        products={products}
        paymentMethods={paymentMethods}
        onPresetChange={handlePresetChange}
        onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
        onExportCsv={handleExportCsv}
        onPrint={() => window.print()}
      />

      {/* 1. Overview KPI Cards */}
      {overview && (
        <DashboardKpiGrid
          overview={overview}
          onClickPeriodOrders={() =>
            openDrilldown(`ช่วง ${filters.from} ถึง ${filters.to}`)
          }
        />
      )}

      {/* 2. Interactive Revenue & Orders Chart (Daily / Hourly / Monthly / Yearly + Compare + Click Drilldown) */}
      <RevenueChartPanel
        isOwner={isOwner}
        periodTab={periodTab}
        selectedYear={selectedYear}
        rows={revenueRows}
        onTabChange={setPeriodTab}
        onYearChange={setSelectedYear}
        onRowClick={handleChartRowClick}
      />

      {/* 3. Top Products & Popularity (Prominent) */}
      <TopProductsPanel products={productsSold} />

      {/* 4. Payment Methods & Cancelled Orders Summary */}
      <Paper sx={{ p: 1.25 }} elevation={1}>
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            justifyContent: "space-between",
            mb: 0.75,
          }}
        >
          <Typography
            variant="subtitle1"
            color="primary"
            sx={{ fontWeight: 700 }}
          >
            สรุปช่องทางการชำระเงิน & ออเดอร์ที่ยกเลิก
          </Typography>
          <Chip
            label="ช่องทางขาย: หน้าร้าน POS"
            variant="outlined"
            color="primary"
          />
        </Stack>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ช่องทางชำระเงิน</TableCell>
                <TableCell align="right">จำนวนครั้ง</TableCell>
                <TableCell align="right">สัดส่วน (%)</TableCell>
                <TableCell align="right">ยอดรวม (บาท)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    ยังไม่มีรายการชำระเงินในช่วงเวลานี้
                  </TableCell>
                </TableRow>
              ) : (
                payments.map((p) => {
                  const pct =
                    totalPaymentsAmount > 0
                      ? ((p.totalAmount / totalPaymentsAmount) * 100).toFixed(1)
                      : "0.0";
                  return (
                    <TableRow key={p.methodName}>
                      <TableCell sx={{ fontWeight: 600 }}>
                        {p.methodName}
                      </TableCell>
                      <TableCell align="right">{p.transactionCount}</TableCell>
                      <TableCell align="right">{pct}%</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        ฿{formatTHB(p.totalAmount)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
              {overview && overview.cancelledOrdersCount > 0 && (
                <TableRow sx={{ bgcolor: "#FFEBEE" }}>
                  <TableCell sx={{ fontWeight: 700, color: "error.main" }}>
                    ออเดอร์ที่ยกเลิก / คืนเงิน
                  </TableCell>
                  <TableCell align="right" sx={{ color: "error.main" }}>
                    {overview.cancelledOrdersCount} บิล
                  </TableCell>
                  <TableCell align="right">-</TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontWeight: 700, color: "error.main" }}
                  >
                    ฿{formatTHB(overview.cancelledAmount)}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* 5. Drill-down Orders Modal */}
      <OrdersDrilldownDialog
        open={drillOpen}
        title={drillTitle}
        loading={drillLoading}
        orders={drillOrders}
        onClose={() => setDrillOpen(false)}
      />
    </Stack>
  );
};
