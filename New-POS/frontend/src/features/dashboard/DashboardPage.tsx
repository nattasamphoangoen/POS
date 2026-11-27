import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, formatTHB } from '../../services/api';
import type {
  PaymentSummaryRow,
  ProductSoldRow,
  ReportOverview,
  RevenuePeriodRow,
} from '../../types/pos.types';

export const DashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [payments, setPayments] = useState<PaymentSummaryRow[]>([]);
  const [productsSold, setProductsSold] = useState<ProductSoldRow[]>([]);
  const [periodTab, setPeriodTab] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [revenueRows, setRevenueRows] = useState<RevenuePeriodRow[]>([]);

  useEffect(() => {
    Promise.all([
      api.get<ReportOverview>('/reports/overview'),
      api.get<PaymentSummaryRow[]>('/reports/payments'),
      api.get<ProductSoldRow[]>('/reports/products-sold'),
    ]).then(([ov, pay, prod]) => {
      setOverview(ov.data);
      setPayments(pay.data);
      setProductsSold(prod.data);
    });
  }, []);

  useEffect(() => {
    if (!overview?.isOwner) return;
    const url =
      periodTab === 'daily'
        ? '/reports/revenue/daily?days=30'
        : periodTab === 'monthly'
        ? `/reports/revenue/monthly?year=${year}`
        : '/reports/revenue/yearly';
    api.get<RevenuePeriodRow[]>(url).then((res) => setRevenueRows(res.data));
  }, [overview?.isOwner, periodTab, year]);

  if (!overview) {
    return <Typography variant="body2">กำลังโหลดข้อมูลสรุปรายได้...</Typography>;
  }

  const kpiCards = overview.isOwner
    ? [
        { label: 'รายได้วันนี้', value: `฿${formatTHB(overview.todayRevenue)}`, sub: `${overview.todayOrders} บิล` },
        { label: 'รายได้เดือนนี้', value: `฿${formatTHB(overview.monthRevenue)}`, sub: `${overview.monthOrders} บิล` },
        { label: 'รายได้ปีนี้', value: `฿${formatTHB(overview.yearRevenue)}`, sub: `${overview.yearOrders} บิล` },
        { label: 'รายได้รวมทั้งหมด', value: `฿${formatTHB(overview.totalRevenue)}`, sub: `${overview.totalOrders} บิล • ${overview.totalItemsSold} ชิ้น` },
      ]
    : [
        { label: 'ยอดขายวันนี้', value: `฿${formatTHB(overview.todayRevenue)}`, sub: `${overview.todayOrders} บิล` },
        { label: 'สินค้าที่ขายได้วันนี้', value: `${overview.totalItemsSold} ชิ้น`, sub: `เฉลี่ย ฿${formatTHB(overview.averageOrderValue)} / บิล` },
      ];

  return (
    <Stack spacing={1.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h6" color="primary">
          {overview.isOwner ? 'แดชบอร์ดเจ้าของร้าน • สรุปรายได้ & ยอดขาย' : 'รายงานยอดขายประจำวัน (ผู้จัดการร้าน)'}
        </Typography>
        <Chip
          label={overview.isOwner ? 'สิทธิ์เจ้าของร้าน (รายวัน / รายเดือน / รายปี)' : 'สิทธิ์ผู้จัดการร้าน (เฉพาะวันนี้)'}
          color={overview.isOwner ? 'primary' : 'secondary'}
        />
      </Box>

      {!overview.isOwner && (
        <Alert severity="info">
          ผู้จัดการร้านสามารถดูยอดขายประจำวันได้ สำหรับสรุปรายเดือนและรายปีจะเข้าถึงได้เฉพาะเจ้าของร้าน (superadmin)
        </Alert>
      )}

      {/* KPI Cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 1,
        }}
      >
        {kpiCards.map((k) => (
          <Card key={k.label} variant="outlined">
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">
                {k.label}
              </Typography>
              <Typography variant="h5" color="primary" sx={{ my: 0.25 }}>
                {k.value}
              </Typography>
              <Typography variant="caption" color="secondary.dark" sx={{ fontWeight: 600 }}>
                {k.sub}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Owner Daily / Monthly / Yearly Revenue Chart & Table */}
      {overview.isOwner && (
        <Paper sx={{ p: 1.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: "center", justifyContent: "space-between",  mb: 1 }}>
            <Tabs
              value={periodTab}
              onChange={(_, v) => setPeriodTab(v)}
              sx={{ minHeight: 34, '& .MuiTab-root': { minHeight: 34, py: 0.5 } }}
            >
              <Tab label="สรุปรายวัน (30 วันล่าสุด)" value="daily" />
              <Tab label="สรุปรายเดือน" value="monthly" />
              <Tab label="สรุปรายปี" value="yearly" />
            </Tabs>

            {periodTab === 'monthly' && (
              <TextField
                label="ปี ค.ศ."
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
                sx={{ width: 110 }}
              />
            )}
          </Stack>

          <Box sx={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={revenueRows}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <RechartsTooltip formatter={(v) => [`฿${formatTHB(Number(v))}`, 'รายได้']} />
                <Bar dataKey="revenue" fill="#4E342E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Box>

          <Box sx={{ overflowX: 'auto', mt: 1, maxHeight: 240 }}>
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>ช่วงเวลา</TableCell>
                  <TableCell align="right">จำนวนออเดอร์</TableCell>
                  <TableCell align="right">รายได้รวม (บาท)</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {revenueRows.map((row) => (
                  <TableRow key={row.period}>
                    <TableCell>{row.label}</TableCell>
                    <TableCell align="right">{row.orderCount}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      ฿{formatTHB(row.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Paper>
      )}

      {/* Payment Breakdown & Products Sold */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1.2fr' }, gap: 1.5 }}>
        <Paper sx={{ p: 1.5 }}>
          <Typography variant="subtitle1" color="primary" sx={{ mb: 1 }}>
            สรุปผลการจ่ายเงินแยกตามช่องทาง
          </Typography>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ช่องทางชำระเงิน</TableCell>
                <TableCell align="right">จำนวนครั้ง</TableCell>
                <TableCell align="right">ยอดรวม (บาท)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.methodName}>
                  <TableCell>{p.methodName}</TableCell>
                  <TableCell align="right">{p.transactionCount}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    ฿{formatTHB(p.totalAmount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>

        <Paper sx={{ p: 1.5 }}>
          <Typography variant="subtitle1" color="primary" sx={{ mb: 1 }}>
            สรุปสินค้าที่ขายได้ (เรียงตามจำนวนขาย)
          </Typography>
          <Box sx={{ maxHeight: 320, overflowY: 'auto' }}>
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>ชื่อสินค้า</TableCell>
                  <TableCell align="right">จำนวนที่ขาย</TableCell>
                  <TableCell align="right">ยอดขายรวม (บาท)</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {productsSold.map((item) => (
                  <TableRow key={item.productId}>
                    <TableCell>{item.productName}</TableCell>
                    <TableCell align="right">{item.quantitySold}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      ฿{formatTHB(item.totalRevenue)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Paper>
      </Box>
    </Stack>
  );
};
