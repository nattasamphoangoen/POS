import React, { useEffect, useState } from "react";
import jsQR from "jsqr";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LockIcon from "@mui/icons-material/Lock";
import { QRCodeSVG } from "qrcode.react";
import { api, API_BASE_URL, formatTHB } from "../../services/api";
import type { QrSettingItem } from "../../types/pos.types";

export const QrSettingsPage: React.FC = () => {
  const [history, setHistory] = useState<QrSettingItem[]>([]);
  const [label, setLabel] = useState("PromptPay หลักของร้าน");
  const [accountName, setAccountName] = useState("");
  const [promptPayId, setPromptPayId] = useState("");
  const [rawEmvPayload, setRawEmvPayload] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [decodeStatus, setDecodeStatus] = useState<string>("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  // Live Amount-Lock Test
  const [testAmount, setTestAmount] = useState("85.50");
  const [testQrPayload, setTestQrPayload] = useState<string | null>(null);
  const [testQrAccount, setTestQrAccount] = useState<string>("");

  const loadHistory = async () => {
    const res = await api.get<QrSettingItem[]>("/qrsettings");
    setHistory(res.data);
  };

  useEffect(() => {
    loadHistory().catch(() => {});
  }, []);

  const decodeQrFile = (file: File) => {
    setDecodeStatus("กำลังอ่านข้อมูล EMVCo จากรูปภาพ QR...");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPreviewUrl(dataUrl);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          setRawEmvPayload(code.data);
          setDecodeStatus(
            "ถอดรหัส PromptPay QR สำเร็จ! ระบบสามารถนำ QR นี้ไปล็อกยอดเงินอัตโนมัติได้",
          );
        } else {
          setDecodeStatus(
            "ไม่สามารถถอดรหัสจากรูปภาพได้อัตโนมัติ กรุณาระบุหมายเลขพร้อมเพย์เพิ่มเติมด้านล่างเพื่อให้ล็อกยอดเงินได้",
          );
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    decodeQrFile(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("label", label);
      if (accountName.trim())
        formData.append("accountName", accountName.trim());
      if (promptPayId.trim())
        formData.append("promptPayId", promptPayId.trim());
      if (rawEmvPayload.trim())
        formData.append("rawEmvPayload", rawEmvPayload.trim());
      if (selectedFile) formData.append("qrImage", selectedFile);

      await api.post("/qrsettings/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setSuccess("บันทึกและเปิดใช้งาน PromptPay QR Code เรียบร้อยแล้ว");
      setSelectedFile(null);
      setPreviewUrl(null);
      setRawEmvPayload("");
      setDecodeStatus("");
      await loadHistory();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "อัปโหลดไม่สำเร็จ";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (id: number) => {
    await api.put(`/qrsettings/${id}/activate`);
    setSuccess("เปลี่ยน QR Code ที่ใช้งานอยู่เรียบร้อยแล้ว");
    await loadHistory();
  };

  const handleTestGenerate = async () => {
    setError("");
    try {
      const res = await api.post("/qrsettings/generate-locked", {
        amount: Number(testAmount) || 0,
      });
      setTestQrPayload(res.data.payload);
      setTestQrAccount(res.data.accountName || "");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "สร้าง QR ทดสอบไม่สำเร็จ";
      setError(msg);
    }
  };

  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Box>
          <Typography variant="h6" color="primary">
            ตั้งค่าและอัปโหลด QR Code พร้อมเพย์ (เฉพาะเจ้าของร้าน)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            อัปโหลดรูป PromptPay QR ที่สร้างไว้แล้ว ระบบจะถอดรหัส EMVCo
            และล็อกจำนวนเงินอัตโนมัติ (Tag 54 + CRC16) เมื่อส่งไปยังจอฝั่งลูกค้า
          </Typography>
        </Box>
        <Chip icon={<LockIcon />} label="Superadmin Only" color="primary" />
      </Box>

      {error && <Alert severity="error">{error}</Alert>}
      {success && <Alert severity="success">{success}</Alert>}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1.3fr 1fr" },
          gap: 1.5,
        }}
      >
        {/* Upload / Configure Form */}
        <Paper sx={{ p: 1.5 }} component="form" onSubmit={handleUpload}>
          <Typography variant="subtitle1" sx={{ mb: 1 }}>
            อัปโหลด PromptPay QR Code ใหม่
          </Typography>

          <Stack spacing={1}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flexWrap: "wrap",
              }}
            >
              <Button
                variant="outlined"
                component="label"
                startIcon={<CloudUploadIcon />}
              >
                เลือกไฟล์รูป QR พร้อมเพย์ (.png / .jpg)
                <input
                  type="file"
                  hidden
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                />
              </Button>
              {selectedFile && (
                <Typography variant="caption">{selectedFile.name}</Typography>
              )}
            </Box>

            {decodeStatus && (
              <Alert severity={rawEmvPayload ? "success" : "info"}>
                {decodeStatus}
              </Alert>
            )}

            {previewUrl && (
              <Box sx={{ display: "flex", justifyContent: "center" }}>
                <Box
                  component="img"
                  src={previewUrl}
                  alt="Preview QR"
                  sx={{
                    width: 160,
                    height: 160,
                    objectFit: "contain",
                    border: "1px solid #ddd",
                    borderRadius: 1,
                    p: 0.5,
                  }}
                />
              </Box>
            )}

            <TextField
              label="ชื่อเรียก QR (Label)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              fullWidth
              required
            />
            <TextField
              label="ชื่อบัญชีผู้รับเงิน (แสดงบนจอฝั่งลูกค้า)"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="เช่น บจก. ซีโอที คอฟฟี่"
              fullWidth
            />
            <TextField
              label="หมายเลขพร้อมเพย์ (เบอร์โทร 10 หลัก / เลขผู้เสียภาษี 13 หลัก / e-Wallet 15 หลัก)"
              value={promptPayId}
              onChange={(e) => setPromptPayId(e.target.value)}
              placeholder="ระบบจะดึงจากรูป QR อัตโนมัติ หรือกรอกเองได้"
              fullWidth
            />
            <TextField
              label="EMVCo Payload (ถอดรหัสอัตโนมัติจากรูป QR)"
              value={rawEmvPayload}
              onChange={(e) => setRawEmvPayload(e.target.value)}
              multiline
              rows={2}
              fullWidth
            />

            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              startIcon={<QrCode2Icon />}
            >
              {saving ? "กำลังบันทึก..." : "บันทึกและเปิดใช้งาน QR นี้"}
            </Button>
          </Stack>
        </Paper>

        {/* Live Test Amount-Locked QR */}
        <Paper
          sx={{
            p: 1.5,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Typography variant="subtitle1" sx={{ mb: 1 }}>
            ทดสอบสร้าง QR ล็อกยอดเงินจริง
          </Typography>
          <Stack
            direction="row"
            spacing={0.5}
            sx={{ mb: 1.5, width: "100%", maxWidth: 320 }}
          >
            <TextField
              label="ยอดเงินทดสอบ (บาท)"
              type="number"
              value={testAmount}
              onChange={(e) => setTestAmount(e.target.value)}
              fullWidth
            />
            <Button
              variant="contained"
              color="secondary"
              onClick={handleTestGenerate}
              sx={{ whiteSpace: "nowrap" }}
            >
              สร้าง QR
            </Button>
          </Stack>

          {testQrPayload ? (
            <>
              <Box
                sx={{
                  p: 1.5,
                  border: "2px solid #113566",
                  borderRadius: 2,
                  bgcolor: "#fff",
                }}
              >
                <QRCodeSVG value={testQrPayload} size={190} level="M" />
              </Box>
              <Typography variant="h6" color="primary" sx={{ mt: 1 }}>
                ยอดล็อก: ฿{formatTHB(Number(testAmount) || 0)}
              </Typography>
              {testQrAccount && (
                <Typography variant="caption" color="text.secondary">
                  บัญชี: {testQrAccount}
                </Typography>
              )}
              <Typography
                variant="caption"
                color="success.main"
                sx={{ mt: 0.5 }}
              >
                ลองสแกนด้วยแอปธนาคาร ยอดเงินจะถูกล็อกไม่สามารถแก้ไขได้
              </Typography>
            </>
          ) : (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ textAlign: "center" }}
            >
              ระบุยอดเงินแล้วกด "สร้าง QR" เพื่อทดสอบการทำงานของระบบล็อกยอดเงิน
            </Typography>
          )}
        </Paper>
      </Box>

      {/* History Table */}
      <Paper sx={{ p: 1.5 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>
          ประวัติ PromptPay QR Code ทั้งหมด
        </Typography>
        <Divider sx={{ mb: 1 }} />
        <Box sx={{ overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ชื่อเรียก</TableCell>
                <TableCell>ชื่อบัญชี</TableCell>
                <TableCell>PromptPay ID</TableCell>
                <TableCell>ล็อกยอดได้</TableCell>
                <TableCell>รูปต้นฉบับ</TableCell>
                <TableCell>สถานะ</TableCell>
                <TableCell align="right">จัดการ</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {history.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.label}</TableCell>
                  <TableCell>{item.accountName || "-"}</TableCell>
                  <TableCell>{item.promptPayId || "-"}</TableCell>
                  <TableCell>
                    <Chip
                      label={
                        item.hasRawEmvPayload || item.promptPayId
                          ? "รองรับล็อกยอด"
                          : "ภาพนิ่ง"
                      }
                      color={
                        item.hasRawEmvPayload || item.promptPayId
                          ? "success"
                          : "default"
                      }
                    />
                  </TableCell>
                  <TableCell>
                    {item.originalImageUrl ? (
                      <a
                        href={`${API_BASE_URL}${item.originalImageUrl}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        ดูรูปที่อัปโหลด
                      </a>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell>
                    {item.isActive ? (
                      <Chip
                        icon={<CheckCircleIcon />}
                        label="ใช้งานอยู่"
                        color="success"
                      />
                    ) : (
                      <Chip label="ไม่ได้ใช้งาน" variant="outlined" />
                    )}
                  </TableCell>
                  <TableCell align="right">
                    {!item.isActive && (
                      <Button
                        variant="outlined"
                        onClick={() => handleActivate(item.id)}
                      >
                        เปิดใช้งาน
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Paper>
    </Stack>
  );
};
