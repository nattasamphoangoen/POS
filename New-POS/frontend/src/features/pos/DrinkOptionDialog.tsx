import React, { useEffect, useMemo, useState } from 'react';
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
import type { Product, ProductOptionGroup } from '../../types/pos.types';

const TEMP_OPTIONS = ['ร้อน', 'เย็น', 'ปั่น'] as const;
const SWEET_LEVELS = ['100% ปกติ', '75% หวานน้อย', '50% หวานกลาง', '25% หวานนิดเดียว', '0% ไม่หวาน'];
const ICE_LEVELS = ['น้ำแข็งปกติ', 'น้ำแข็งน้อย', 'แยกน้ำแข็ง'];

export interface DrinkCustomization {
  quantity: number;
  sweetLevel: string;
  iceLevel: string;
  note: string;
  extraPrice: number;
  addons: Product[];
}

interface DrinkOptionDialogProps {
  product: Product | null;
  availableAddons: Product[];
  onClose: () => void;
  onConfirm: (product: Product, options: DrinkCustomization) => void;
}

export function parseProductOptions(optionsJson?: string | null): ProductOptionGroup[] {
  if (!optionsJson) return [];
  try {
    const parsed = JSON.parse(optionsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const DrinkOptionDialog: React.FC<DrinkOptionDialogProps> = ({
  product,
  availableAddons,
  onClose,
  onConfirm,
}) => {
  const customGroups = useMemo(() => parseProductOptions(product?.optionsJson), [product?.optionsJson]);
  const hasCustomGroups = customGroups.length > 0;

  // Dynamic selections when product defines its own option groups: groupIndex -> selected choice labels
  const [selectedMap, setSelectedMap] = useState<Record<number, string[]>>({});

  // Fallback state when product has no custom OptionsJson configured yet
  const [temp, setTemp] = useState<'ร้อน' | 'เย็น' | 'ปั่น'>('เย็น');
  const [sweetLevel, setSweetLevel] = useState(SWEET_LEVELS[0]);
  const [iceLevel, setIceLevel] = useState(ICE_LEVELS[0]);
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);

  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!product) return;
    const groups = parseProductOptions(product.optionsJson);
    if (groups.length > 0) {
      const initial: Record<number, string[]> = {};
      groups.forEach((g, idx) => {
        // Auto-select first option for single-select groups (not multi-select)
        if (!g.multiSelect && g.choices.length > 0) {
          initial[idx] = [g.choices[0].label];
        } else {
          initial[idx] = [];
        }
      });
      setSelectedMap(initial);
    } else {
      setTemp('เย็น');
      setSweetLevel(SWEET_LEVELS[0]);
      setIceLevel(ICE_LEVELS[0]);
      setSelectedAddonIds([]);
    }
    setQuantity(1);
    setNote('');
  }, [product]);

  if (!product) return null;

  const toggleCustomChoice = (gIdx: number, label: string, multiSelect: boolean) => {
    setSelectedMap((prev) => {
      const current = prev[gIdx] || [];
      if (multiSelect) {
        const exists = current.includes(label);
        return { ...prev, [gIdx]: exists ? current.filter((x) => x !== label) : [...current, label] };
      }
      return { ...prev, [gIdx]: [label] };
    });
  };

  // Compute extra price & preview total
  let customExtraPrice = 0;
  if (hasCustomGroups) {
    customGroups.forEach((g, gIdx) => {
      const picked = selectedMap[gIdx] || [];
      g.choices.forEach((c) => {
        if (picked.includes(c.label)) {
          customExtraPrice += Number(c.priceDelta) || 0;
        }
      });
    });
  }

  const showIceSelector = temp === 'เย็น';
  const selectedAddons = hasCustomGroups ? [] : availableAddons.filter((a) => selectedAddonIds.includes(a.id));
  const addonsUnitPrice = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const totalPreview = (product.price + customExtraPrice + addonsUnitPrice) * quantity;

  const toggleAddon = (addonId: number) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const handleConfirm = () => {
    if (hasCustomGroups) {
      const pickedLabels: string[] = [];
      let pickedSweet = '';
      let pickedTempOrIce = '';

      customGroups.forEach((g, gIdx) => {
        const picked = selectedMap[gIdx] || [];
        if (picked.length === 0) return;
        const joined = picked.join(', ');
        if (/หวาน|sweet/i.test(g.name) && !pickedSweet) {
          pickedSweet = joined;
        } else if (/รูปแบบ|น้ำแข็ง|ร้อน|เย็น|temp|ice/i.test(g.name)) {
          pickedTempOrIce = [pickedTempOrIce, joined].filter(Boolean).join(' • ');
        } else {
          pickedLabels.push(joined);
        }
      });

      const combinedNote = [...pickedLabels, note.trim()].filter(Boolean).join(' • ');

      onConfirm(product, {
        quantity,
        sweetLevel: pickedSweet,
        iceLevel: pickedTempOrIce,
        note: combinedNote,
        extraPrice: customExtraPrice,
        addons: [],
      });
      return;
    }

    const icePart = showIceSelector ? iceLevel : '';
    const combinedIce = [temp, icePart].filter(Boolean).join(' • ');

    onConfirm(product, {
      quantity,
      sweetLevel,
      iceLevel: combinedIce,
      note: note.trim(),
      extraPrice: 0,
      addons: selectedAddons,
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
          {hasCustomGroups ? (
            customGroups.map((group, gIdx) => {
              const picked = selectedMap[gIdx] || [];
              return (
                <Box key={gIdx}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                    {group.name} {group.multiSelect ? '(เลือกได้หลายรายการ)' : ''}
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {group.choices.map((choice, cIdx) => {
                      const isSelected = picked.includes(choice.label);
                      const labelText =
                        choice.priceDelta > 0
                          ? `${choice.label} (+${formatBaht(choice.priceDelta)})`
                          : choice.label;
                      return (
                        <Chip
                          key={cIdx}
                          label={labelText}
                          color={isSelected ? (group.multiSelect ? 'success' : 'primary') : 'default'}
                          variant={isSelected ? 'filled' : 'outlined'}
                          onClick={() => toggleCustomChoice(gIdx, choice.label, group.multiSelect)}
                        />
                      );
                    })}
                  </Box>
                </Box>
              );
            })
          ) : (
            <>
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

              {availableAddons.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                    เพิ่มช็อต / ท็อปปิ้ง (เลือกได้หลายรายการ)
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {availableAddons.map((addon) => {
                      const selected = selectedAddonIds.includes(addon.id);
                      return (
                        <Chip
                          key={addon.id}
                          label={`${addon.name} (+${formatBaht(addon.price)})`}
                          color={selected ? 'success' : 'default'}
                          variant={selected ? 'filled' : 'outlined'}
                          onClick={() => toggleAddon(addon.id)}
                        />
                      );
                    })}
                  </Box>
                </Box>
              )}
            </>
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
            placeholder="เช่น ไม่ใส่ฟองนม, ใส่แก้วส่วนตัว"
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
          เพิ่มลงตะกร้า ({formatBaht(totalPreview)})
        </Button>
      </DialogActions>
    </Dialog>
  );
};
