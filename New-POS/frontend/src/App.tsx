import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { coffeeTheme } from "./theme/theme";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { AppLayout } from "./components/AppLayout";
import { LoginPage } from "./features/auth/LoginPage";
import { PosPage } from "./features/pos/PosPage";
import { CustomerDisplayPage } from "./features/customer-display/CustomerDisplayPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { QrSettingsPage } from "./features/qr-settings/QrSettingsPage";
import { ProductsPage } from "./features/products/ProductsPage";
import { PaymentMethodsPage } from "./features/payment-methods/PaymentMethodsPage";
import { OrdersPage } from "./features/orders/OrdersPage";
import { UsersPage } from "./features/users/UsersPage";
import { MyOrdersPage } from "./features/customer-portal/MyOrdersPage";
import type { UserRole } from "./types/pos.types";

const ProtectedRoute: React.FC<{
  roles: UserRole[];
  children: React.ReactNode;
}> = ({ roles, children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === "user" ? "/customer-display" : "/pos"}
        replace
      />
    );
  }
  return <AppLayout>{children}</AppLayout>;
};

const RootRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={user.role === "user" ? "/customer-display" : "/pos"}
      replace
    />
  );
};

export function App() {
  return (
    <ThemeProvider theme={coffeeTheme}>
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/customer-display" element={<CustomerDisplayPage />} />

            <Route
              path="/pos"
              element={
                <ProtectedRoute roles={["superadmin", "admin2", "admin1"]}>
                  <PosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute roles={["superadmin", "admin2"]}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/qr-settings"
              element={
                <ProtectedRoute roles={["superadmin"]}>
                  <QrSettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/products"
              element={
                <ProtectedRoute roles={["superadmin", "admin2"]}>
                  <ProductsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment-methods"
              element={
                <ProtectedRoute roles={["superadmin", "admin2"]}>
                  <PaymentMethodsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute roles={["superadmin", "admin2", "admin1"]}>
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedRoute roles={["superadmin"]}>
                  <UsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-orders"
              element={
                <ProtectedRoute roles={["user"]}>
                  <MyOrdersPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
