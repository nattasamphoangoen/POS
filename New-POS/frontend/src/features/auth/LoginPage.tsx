import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CoffeeIcon from "@mui/icons-material/Coffee";
import TvIcon from "@mui/icons-material/Tv";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const loggedIn = await login(username, password);
      if (loggedIn.role === "user") {
        navigate("/customer-display");
      } else {
        navigate("/pos");
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "เข้าสู่ระบบไม่สำเร็จ";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "background.default",
        p: 1,
      }}
    >
      <Card sx={{ maxWidth: 400, width: "100%" }} elevation={3}>
        <CardContent sx={{ p: 2 }}>
          <Stack spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                bgcolor: "primary.main",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CoffeeIcon />
            </Box>
            <Typography variant="h6" color="primary">
              coT Coffee POS System
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ textAlign: "center" }}
            >
              เข้าสู่ระบบสำหรับพนักงาน ผู้จัดการ และเจ้าของร้าน
            </Typography>
          </Stack>

          {error && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={1}>
              <TextField
                label="ชื่อผู้ใช้ (Username)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                fullWidth
                required
              />
              <TextField
                label="รหัสผ่าน (Password)"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                fullWidth
                required
              />
              <Button
                type="submit"
                variant="contained"
                fullWidth
                disabled={submitting}
                sx={{ py: 0.75 }}
              >
                {submitting ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
              </Button>
            </Stack>
          </Box>

          <Divider sx={{ my: 1.5 }} />
          <Button
            variant="outlined"
            color="secondary"
            fullWidth
            startIcon={<TvIcon />}
            onClick={() => window.open("/customer-display", "_blank")}
          >
            เปิดหน้าจอฝั่งลูกค้าหน้าเคาน์เตอร์ (ไม่ต้อง Login)
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
};
