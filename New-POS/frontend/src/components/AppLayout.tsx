import React, { useState } from "react";
import {
  AppBar,
  Box,
  Chip,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  Button,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import TvIcon from "@mui/icons-material/Tv";
import DashboardIcon from "@mui/icons-material/Dashboard";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import CoffeeIcon from "@mui/icons-material/Coffee";
import PaymentIcon from "@mui/icons-material/Payment";
import PeopleIcon from "@mui/icons-material/People";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import LogoutIcon from "@mui/icons-material/Logout";
import { useLocation, useNavigate } from "react-router-dom";
import { ROLE_LABELS, useAuth } from "../features/auth/AuthContext";
import type { UserRole } from "../types/pos.types";

const DRAWER_WIDTH = 220;

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "หน้าขาย POS",
    path: "/pos",
    icon: <PointOfSaleIcon fontSize="small" />,
    roles: ["superadmin", "admin2", "admin1"],
  },
  {
    label: "สรุปรายได้ & รายงาน",
    path: "/dashboard",
    icon: <DashboardIcon fontSize="small" />,
    roles: ["superadmin", "admin2"],
  },
  {
    label: "ตั้งค่า QR พร้อมเพย์",
    path: "/qr-settings",
    icon: <QrCode2Icon fontSize="small" />,
    roles: ["superadmin"],
  },
  {
    label: "จัดการเมนูสินค้า",
    path: "/products",
    icon: <CoffeeIcon fontSize="small" />,
    roles: ["superadmin", "admin2"],
  },
  {
    label: "รูปแบบการชำระเงิน",
    path: "/payment-methods",
    icon: <PaymentIcon fontSize="small" />,
    roles: ["superadmin", "admin2"],
  },
  {
    label: "ประวัติออเดอร์",
    path: "/orders",
    icon: <ReceiptLongIcon fontSize="small" />,
    roles: ["superadmin", "admin2", "admin1"],
  },
  {
    label: "จัดการผู้ใช้งาน",
    path: "/users",
    icon: <PeopleIcon fontSize="small" />,
    roles: ["superadmin"],
  },
  {
    label: "ประวัติการสั่งซื้อของฉัน",
    path: "/my-orders",
    icon: <ReceiptLongIcon fontSize="small" />,
    roles: ["user"],
  },
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role),
  );

  const openCustomerMonitor = () => {
    window.open(
      "/customer-display",
      "CustomerDisplayWindow",
      "width=1024,height=768",
    );
  };

  const drawerContent = (
    <Box sx={{ p: 0.5 }}>
      <Box sx={{ p: 1, display: "flex", alignItems: "center", gap: 0.5 }}>
        <CoffeeIcon color="primary" />
        <Typography variant="subtitle1" color="primary" noWrap>
          coT Coffee POS
        </Typography>
      </Box>
      <List dense sx={{ p: 0.5 }}>
        {visibleItems.map((item) => (
          <ListItemButton
            key={item.path}
            selected={location.pathname === item.path}
            onClick={() => {
              navigate(item.path);
              setMobileOpen(false);
            }}
            sx={{ borderRadius: 1, mb: 0.5, py: 0.75 }}
          >
            <ListItemIcon sx={{ minWidth: 32 }}>{item.icon}</ListItemIcon>
            <ListItemText
              primary={item.label}
              slotProps={{
                primary: { variant: "body2", sx: { fontWeight: 500 } },
              }}
            />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      <AppBar
        position="fixed"
        sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}
        elevation={1}
      >
        <Toolbar variant="dense" sx={{ gap: 1 }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ display: { md: "none" } }}
          >
            <MenuIcon />
          </IconButton>
          <CoffeeIcon fontSize="small" />
          <Typography variant="subtitle1" sx={{ flexGrow: 1 }} noWrap>
            coT Coffee POS
          </Typography>

          {hasRole("superadmin", "admin2", "admin1") && (
            <Tooltip title="เปิดหน้าจอ Monitor ฝั่งลูกค้าในหน้าต่างใหม่ (สำหรับจอที่ 2)">
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<TvIcon />}
                onClick={openCustomerMonitor}
                sx={{ borderColor: "rgba(255,255,255,0.5)" }}
              >
                จอฝั่งลูกค้า
              </Button>
            </Tooltip>
          )}

          {user && (
            <Chip
              label={`${user.fullName} • ${ROLE_LABELS[user.role]}`}
              color="secondary"
              sx={{
                color: "#fff",
                fontWeight: 600,
                display: { xs: "none", sm: "inline-flex" },
              }}
            />
          )}

          <Tooltip title="ออกจากระบบ">
            <IconButton
              color="inherit"
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              <LogoutIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": { width: DRAWER_WIDTH, pt: 6 },
        }}
      >
        {drawerContent}
      </Drawer>

      <Drawer
        variant="permanent"
        sx={{
          display: { xs: "none", md: "block" },
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            pt: 6,
          },
        }}
        open
      >
        {drawerContent}
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, p: 1, pt: 7, minWidth: 0 }}>
        {children}
      </Box>
    </Box>
  );
};
