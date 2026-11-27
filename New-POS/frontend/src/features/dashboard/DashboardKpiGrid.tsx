import React from "react";
import { Box, Card, CardContent, Chip, Stack, Typography } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import { formatTHB } from "../../services/api";
import type { ReportOverview } from "../../types/pos.types";

interface DashboardKpiGridProps {
  overview: ReportOverview;
  onClickPeriodOrders?: () => void;
}

const ChangeBadge: React.FC<{ percent: number; caption: string }> = ({
  percent,
  caption,
}) => {
  const isUp = percent >= 0;
  return (
    <Chip
      icon={
        isUp ? (
          <TrendingUpIcon fontSize="small" />
        ) : (
          <TrendingDownIcon fontSize="small" />
        )
      }
      label={`${isUp ? "+" : ""}${percent}% ${caption}`}
      color={percent === 0 ? "default" : isUp ? "success" : "error"}
      variant="outlined"
      sx={{ height: 22, fontSize: "0.7rem" }}
    />
  );
};

export const DashboardKpiGrid: React.FC<DashboardKpiGridProps> = ({
  overview,
  onClickPeriodOrders,
}) => {
  return (
    <Stack spacing={1}>
      {/* Row 1: Fixed Reference Revenue Cards (Preserving existing Owner Cards) */}
      {overview.isOwner && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
            gap: 0.75,
          }}
        >
          <Card elevation={1}>
            <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
              <Typography variant="caption" color="text.secondary">
                ยอดขายวันนี้
              </Typography>
              <Typography
                variant="h5"
                color="primary"
                sx={{ fontWeight: 700, my: 0.25 }}
              >
                ฿{formatTHB(overview.todayRevenue)}
              </Typography>
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: "center", flexWrap: "wrap", gap: 0.5 }}
              >
                <Typography
                  variant="caption"
                  color="secondary.dark"
                  sx={{ fontWeight: 600 }}
                >
                  {overview.todayOrders} ออเดอร์
                </Typography>
                <ChangeBadge
                  percent={overview.todayVsLastWeekPercent}
                  caption="vs สัปดาห์ก่อน"
                />
              </Stack>
            </CardContent>
          </Card>

          <Card elevation={1}>
            <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
              <Typography variant="caption" color="text.secondary">
                ยอดขายเดือนนี้
              </Typography>
              <Typography
                variant="h5"
                color="primary"
                sx={{ fontWeight: 700, my: 0.25 }}
              >
                ฿{formatTHB(overview.monthRevenue)}
              </Typography>
              <Typography
                variant="caption"
                color="secondary.dark"
                sx={{ fontWeight: 600 }}
              >
                {overview.monthOrders} ออเดอร์
              </Typography>
            </CardContent>
          </Card>

          <Card elevation={1}>
            <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
              <Typography variant="caption" color="text.secondary">
                ยอดขายปีนี้
              </Typography>
              <Typography
                variant="h5"
                color="primary"
                sx={{ fontWeight: 700, my: 0.25 }}
              >
                ฿{formatTHB(overview.yearRevenue)}
              </Typography>
              <Typography
                variant="caption"
                color="secondary.dark"
                sx={{ fontWeight: 600 }}
              >
                {overview.yearOrders} ออเดอร์
              </Typography>
            </CardContent>
          </Card>

          <Card elevation={1}>
            <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
              <Typography variant="caption" color="text.secondary">
                ยอดขายรวมทั้งหมด
              </Typography>
              <Typography
                variant="h5"
                color="primary"
                sx={{ fontWeight: 700, my: 0.25 }}
              >
                ฿{formatTHB(overview.totalRevenue)}
              </Typography>
              <Typography
                variant="caption"
                color="secondary.dark"
                sx={{ fontWeight: 600 }}
              >
                {overview.totalOrders} ออเดอร์ • {overview.totalItemsSold}{" "}
                แก้ว/ชิ้น
              </Typography>
            </CardContent>
          </Card>
        </Box>
      )}

      {/* Row 2: Selected Period Operational KPIs */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
          gap: 0.75,
        }}
      >
        <Card elevation={1} sx={{ borderLeft: "4px solid #C67C4E" }}>
          <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
            <Typography variant="caption" color="text.secondary">
              ยอดขายช่วงที่เลือก (
              {overview.periodStart === overview.periodEnd
                ? overview.periodStart
                : `${overview.periodStart} ถึง ${overview.periodEnd}`}
              )
            </Typography>
            <Typography
              variant="h5"
              color="primary"
              sx={{ fontWeight: 700, my: 0.25 }}
            >
              ฿{formatTHB(overview.periodRevenue)}
            </Typography>
            <ChangeBadge
              percent={overview.revenueChangePercent}
              caption="vs ช่วงก่อนหน้า"
            />
          </CardContent>
        </Card>

        <Card
          elevation={1}
          onClick={onClickPeriodOrders}
          sx={{
            cursor: onClickPeriodOrders ? "pointer" : "default",
            "&:hover": onClickPeriodOrders ? { boxShadow: 3 } : {},
          }}
        >
          <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
            <Typography variant="caption" color="text.secondary">
              จำนวนออเดอร์ (คลิกดูรายการ)
            </Typography>
            <Typography
              variant="h5"
              color="primary"
              sx={{ fontWeight: 700, my: 0.25 }}
            >
              {overview.periodOrders} บิล
            </Typography>
            <ChangeBadge
              percent={overview.ordersChangePercent}
              caption="vs ช่วงก่อนหน้า"
            />
          </CardContent>
        </Card>

        <Card elevation={1}>
          <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
            <Typography variant="caption" color="text.secondary">
              จำนวนแก้ว / ชิ้นที่ขาย
            </Typography>
            <Typography
              variant="h5"
              color="primary"
              sx={{ fontWeight: 700, my: 0.25 }}
            >
              {overview.periodItemsSold} แก้ว/ชิ้น
            </Typography>
            <Typography variant="caption" color="text.secondary">
              เฉลี่ย{" "}
              {overview.periodOrders > 0
                ? (overview.periodItemsSold / overview.periodOrders).toFixed(1)
                : "0.0"}{" "}
              ชิ้น / ออเดอร์
            </Typography>
          </CardContent>
        </Card>

        <Card elevation={1}>
          <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
            <Typography variant="caption" color="text.secondary">
              ยอดเฉลี่ยต่อออเดอร์ (AOV)
            </Typography>
            <Typography
              variant="h5"
              color="primary"
              sx={{ fontWeight: 700, my: 0.25 }}
            >
              ฿{formatTHB(overview.periodAverageOrderValue)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              รวมส่วนลด: ฿{formatTHB(overview.periodDiscount)}
            </Typography>
          </CardContent>
        </Card>

        <Card elevation={1}>
          <CardContent sx={{ p: 1, "&:last-child": { pb: 1 } }}>
            <Typography variant="caption" color="text.secondary">
              ออเดอร์ยกเลิก / คืนเงิน
            </Typography>
            <Typography
              variant="h5"
              color={
                overview.cancelledOrdersCount > 0 ? "error" : "text.primary"
              }
              sx={{ fontWeight: 700, my: 0.25 }}
            >
              {overview.cancelledOrdersCount} บิล
            </Typography>
            <Typography variant="caption" color="text.secondary">
              มูลค่า: ฿{formatTHB(overview.cancelledAmount)}
            </Typography>
          </CardContent>
        </Card>
      </Box>
    </Stack>
  );
};
