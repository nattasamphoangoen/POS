import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CoffeeIcon from '@mui/icons-material/Coffee';
import TvIcon from '@mui/icons-material/Tv';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'เจ้าของร้าน (superadmin)', username: 'owner', password: 'Owner@123', color: 'primary' as const },
  { label: 'ผู้จัดการ (admin2)', username: 'manager', password: 'Manager@123', color: 'secondary' as const },
  { label: 'พนักงาน (admin1)', username: 'staff', password: 'Staff@123', color: 'info' as const },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('owner');
  const [password, setPassword] = useState('Owner@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedIn = await login(username, password);
      if (loggedIn.role === 'user') {
        navigate('/customer-display');
      } else {
        navigate('/pos');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'เข้าสู่ระบบไม่สำเร็จ';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 1,
      }}
    >
      <Card sx={{ maxWidth: 420, width: '100%' }} elevation={3}>
        <CardContent sx={{ p: 2 }}>
          <Stack spacing={1.5} sx={{ alignItems: "center",  mb: 1.5 }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                bgcolor: 'primary.main',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CoffeeIcon />
            </Box>
            <Typography variant="h6" color="primary">
              coT Coffee POS System
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              ระบบขายหน้าร้านกาแฟ พร้อม PromptPay QR ล็อกยอดเงิน & จอฝั่งลูกค้า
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
                fullWidth
                required
              />
              <TextField
                label="รหัสผ่าน (Password)"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                fullWidth
                required
              />
              <Button type="submit" variant="contained" fullWidth disabled={submitting} sx={{ py: 0.75 }}>
                {submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
              </Button>
            </Stack>
          </Box>

          <Divider sx={{ my: 1.5 }}>บัญชีทดสอบ (คลิกเพื่อกรอก)</Divider>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'center' }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <Chip
                key={acc.username}
                label={acc.label}
                color={acc.color}
                variant="outlined"
                onClick={() => {
                  setUsername(acc.username);
                  setPassword(acc.password);
                }}
                clickable
              />
            ))}
          </Box>

          <Divider sx={{ my: 1.5 }} />
          <Button
            variant="outlined"
            color="secondary"
            fullWidth
            startIcon={<TvIcon />}
            onClick={() => window.open('/customer-display', '_blank')}
          >
            เปิดหน้าจอฝั่งลูกค้าหน้าเคาน์เตอร์ (ไม่ต้อง Login)
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
};
