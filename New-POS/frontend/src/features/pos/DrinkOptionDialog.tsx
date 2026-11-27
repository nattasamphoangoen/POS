import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import { formatBaht } from '../../services/api';
import type { Product } from '../../types/pos.types';

const TEMP_OPTIONS = ['ร้อน', 'เย็น', 'ปั่น'] as const;
const SWEET_LEVELS = ['100% ปกติ', '75% หวานน้อย', '50% หวานกลาง', '25% หวานนิดเดียว', '0% ไม่หวาน'];
const ICE_LEVELS = ['น้ำแข็งปกติ', 'น้ำแข็งน้อย', 'แยกน้ำแข็ง'];

export interface DrinkCustomization {
  quantity: number;
  sweetLevel: string;
  iceLevel: string;
  note: string;
}

interface DrinkOptionDialogProps {
  product: Product | null;
  onClose: () => void;
  onConfirm: (product: Product, options: DrinkCustomization) => void;
}

function detectFixedTemp(name: string): 'ร้อน' | 'เย็น' | 'ปั่น' | null {
  if (/ปั่น|frappe/i.test(name)) return 'ปั่น';
  if (/เย็น|iced/i.test(name)) return 'เย็น';
  if (/ร้อน|hot/i.test(name)) return 'ร้อน';
  return null;
}

export const DrinkOptionDialog: React.FC<DrinkOptionDialogProps> = ({ product, onClose, onConfirm }) => {
  const [temp, setTemp] = useState<'ร้อน' | 'เย็น' | 'ปั่น'>('เย็น');
  const [sweetLevel, setSweetLevel] = useState(SWEET_LEVELS[0]);
  const [iceLevel, setIceLevel] = useState(ICE_LEVELS[0]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!product) return;
    setTemp(detectFixedTemp(product.name) ?? 'เย็น');
    setSweetLevel(SWEET_LEVELS[0]);
    setIceLevel(ICE_LEVELS[0]);
    setQuantity(1);
    setNote('');
  }, [product]);

  if (!product) return null;

  const showIceSelector = temp === 'เย็น';

  const handleConfirm = () => {
    const icePart = showIceSelector ? iceLevel : '';
    const combinedIce = [temp, icePart].filter(Boolean).join(' • ');

    onConfirm(product, {
      quantity,
      sweetLevel,
      iceLevel: combinedIce,
      note: note.trim(),
    });
  };

  return (
    <Dialog open={!!product} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ py: 1 }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {product.name}
          </Typography>
          <Typography variant="subtitle1" color="primary" sx={{ fontWeight: 700 }}>
            {formatBaht(product.price)}
          </Typography>
        </Stack>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 1.25 }}>
        <Stack spacing={1.25}>
          {/* Hot / Iced / Frappe selector */}
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              รูปแบบเครื่องดื่ม (ร้อน / เย็น / ปั่น)
            </Typography>
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
              {TEMP_OPTIONS.map((t) => (
                <Chip
                  key={t}
                  label={t}
                  color={temp === t ? 'secondary' : 'default'}
                  variant={temp === t ? 'filled' : 'outlined'}
                  onClick={() => setTemp(t)}
                />
              ))}
            </Stack>
          </Box>

          {/* Sweet Level */}
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              ระดับความหวาน
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {SWEET_LEVELS.map((s) => (
                <Chip
                  key={s}
                  label={s}
                  color={sweetLevel === s ? 'primary' : 'default'}
                  variant={sweetLevel === s ? 'filled' : 'outlined'}
                  onClick={() => setSweetLevel(s)}
                />
              ))}
            </Box>
          </Box>

          {/* Ice Level (only for iced drinks) */}
          {showIceSelector && (
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                น้ำแข็ง
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {ICE_LEVELS.map((ic) => (
                  <Chip
                    key={ic}
                    label={ic}
                    color={iceLevel === ic ? 'secondary' : 'default'}
                    variant={iceLevel === ic ? 'filled' : 'outlined'}
                    onClick={() => setIceLevel(ic)}
                  />
                ))}
              </Box>
            </Box>
          )}

          {/* Quantity & Note */}
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              จำนวน:
            </Typography>
            <IconButton onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
              <RemoveIcon fontSize="small" />
            </IconButton>
            <Typography variant="body1" sx={{ fontWeight: 700, minWidth: 24, textAlign: 'center' }}>
              {quantity}
            </Typography>
            <IconButton onClick={() => setQuantity((q) => q + 1)}>
              <AddIcon fontSize="small" />
            </IconButton>
          </Stack>

          <TextField
            label="หมายเหตุเพิ่มเติม (ถ้ามี)"
            placeholder="เช่น นมโอ๊ต, เพิ่มช็อต, ไม่ใส่ฟองนม"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            fullWidth
          />
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 1 }}>
        <Button onClick={onClose} color="inherit">
          ยกเลิก
        </Button>
        <Button variant="contained" onClick={handleConfirm}>
          เพิ่มลงตะกร้า ({formatBaht(product.price * quantity)})
        </Button>
      </DialogActions>
    </Dialog>
  );
};
