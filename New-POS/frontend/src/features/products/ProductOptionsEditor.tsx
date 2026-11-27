import React from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { ProductOptionGroup } from '../../types/pos.types';

const PRESET_GROUPS: { label: string; group: ProductOptionGroup }[] = [
  {
    label: '+ รูปแบบ (ร้อน/เย็น/ปั่น)',
    group: {
      name: 'รูปแบบเครื่องดื่ม',
      multiSelect: false,
      required: true,
      choices: [
        { label: 'ร้อน', priceDelta: 0 },
        { label: 'เย็น', priceDelta: 0 },
        { label: 'ปั่น', priceDelta: 10 },
      ],
    },
  },
  {
    label: '+ ความหวาน (0-100%)',
    group: {
      name: 'ระดับความหวาน',
      multiSelect: false,
      required: true,
      choices: [
        { label: '100% ปกติ', priceDelta: 0 },
        { label: '75%', priceDelta: 0 },
        { label: '50%', priceDelta: 0 },
        { label: '25%', priceDelta: 0 },
        { label: '0% ไม่หวาน', priceDelta: 0 },
      ],
    },
  },
  {
    label: '+ ชนิดนม',
    group: {
      name: 'ชนิดนม',
      multiSelect: false,
      required: false,
      choices: [
        { label: 'นมโค', priceDelta: 0 },
        { label: 'นมโอ๊ต', priceDelta: 25 },
        { label: 'นมอัลมอนด์', priceDelta: 25 },
      ],
    },
  },
  {
    label: '+ น้ำแข็ง',
    group: {
      name: 'น้ำแข็ง',
      multiSelect: false,
      required: false,
      choices: [
        { label: 'น้ำแข็งปกติ', priceDelta: 0 },
        { label: 'น้ำแข็งน้อย', priceDelta: 0 },
        { label: 'แยกน้ำแข็ง', priceDelta: 0 },
      ],
    },
  },
  {
    label: '+ ท็อปปิ้ง / เพิ่มช็อต',
    group: {
      name: 'เพิ่มเติม / ท็อปปิ้ง',
      multiSelect: true,
      required: false,
      choices: [
        { label: 'เพิ่มช็อตกาแฟ', priceDelta: 20 },
        { label: 'เพิ่มโกโก้', priceDelta: 15 },
      ],
    },
  },
];

interface ProductOptionsEditorProps {
  groups: ProductOptionGroup[];
  onChange: (next: ProductOptionGroup[]) => void;
}

export const ProductOptionsEditor: React.FC<ProductOptionsEditorProps> = ({ groups, onChange }) => {
  const addPreset = (group: ProductOptionGroup) => {
    const cloned: ProductOptionGroup = {
      ...group,
      choices: group.choices.map((c) => ({ ...c })),
    };
    onChange([...groups, cloned]);
  };

  const addEmptyGroup = () => {
    onChange([
      ...groups,
      {
        name: 'ตัวเลือกเพิ่มเติม',
        multiSelect: false,
        required: false,
        choices: [{ label: 'ตัวเลือก 1', priceDelta: 0 }],
      },
    ]);
  };

  const updateGroup = (idx: number, patch: Partial<ProductOptionGroup>) => {
    onChange(groups.map((g, i) => (i === idx ? { ...g, ...patch } : g)));
  };

  const removeGroup = (idx: number) => {
    onChange(groups.filter((_, i) => i !== idx));
  };

  const addChoice = (gIdx: number) => {
    const g = groups[gIdx];
    updateGroup(gIdx, {
      choices: [...g.choices, { label: '', priceDelta: 0 }],
    });
  };

  const updateChoice = (gIdx: number, cIdx: number, field: 'label' | 'priceDelta', val: string | number) => {
    const g = groups[gIdx];
    updateGroup(gIdx, {
      choices: g.choices.map((c, i) => (i === cIdx ? { ...c, [field]: val } : c)),
    });
  };

  const removeChoice = (gIdx: number, cIdx: number) => {
    const g = groups[gIdx];
    updateGroup(gIdx, {
      choices: g.choices.filter((_, i) => i !== cIdx),
    });
  };

  return (
    <Box>
      <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 700, mb: 0.5 }}>
        กำหนดตัวเลือกเฉพาะของเมนูนี้ (ไม่บังคับ — เว้นว่างได้สำหรับเบเกอรี่)
      </Typography>

      {/* Preset Quick Add Chips */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
        {PRESET_GROUPS.map((p) => (
          <Chip
            key={p.label}
            label={p.label}
            color="secondary"
            variant="outlined"
            clickable
            onClick={() => addPreset(p.group)}
          />
        ))}
        <Chip label="+ สร้างกลุ่มตัวเลือกเอง" color="primary" variant="outlined" clickable onClick={addEmptyGroup} />
      </Box>

      {groups.length === 0 ? (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
          ยังไม่ได้กำหนดตัวเลือกเฉพาะ — คลิกปุ่มด้านบนเพื่อเพิ่มกลุ่มตัวเลือก เช่น ร้อน/เย็น, ความหวาน, ชนิดนม, เพิ่มช็อต
        </Typography>
      ) : (
        <Stack spacing={1}>
          {groups.map((group, gIdx) => (
            <Paper key={gIdx} variant="outlined" sx={{ p: 1, bgcolor: '#FAF8F5' }}>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mb: 0.75 }}>
                <TextField
                  label="ชื่อกลุ่มตัวเลือก"
                  value={group.name}
                  onChange={(e) => updateGroup(gIdx, { name: e.target.value })}
                  sx={{ flexGrow: 1 }}
                />
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={group.multiSelect}
                      onChange={(e) => updateGroup(gIdx, { multiSelect: e.target.checked })}
                    />
                  }
                  label={<Typography variant="caption">เลือกหลายอัน</Typography>}
                  sx={{ mx: 0.5 }}
                />
                <IconButton color="error" size="small" onClick={() => removeGroup(gIdx)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>

              <Stack spacing={0.5}>
                {group.choices.map((choice, cIdx) => (
                  <Stack key={cIdx} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <TextField
                      placeholder="ชื่อตัวเลือก (เช่น ร้อน, 25%, นมโอ๊ต, เพิ่มช็อต)"
                      value={choice.label}
                      onChange={(e) => updateChoice(gIdx, cIdx, 'label', e.target.value)}
                      sx={{ flexGrow: 1 }}
                    />
                    <TextField
                      label="+ราคา"
                      type="number"
                      value={choice.priceDelta}
                      onChange={(e) => updateChoice(gIdx, cIdx, 'priceDelta', Math.max(0, Number(e.target.value) || 0))}
                      sx={{ width: 92 }}
                      slotProps={{ htmlInput: { min: 0 } }}
                    />
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => removeChoice(gIdx, cIdx)}
                      disabled={group.choices.length <= 1}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>

              <Divider sx={{ my: 0.75 }} />
              <Button size="small" startIcon={<AddIcon />} onClick={() => addChoice(gIdx)}>
                เพิ่มตัวเลือกในกลุ่มนี้
              </Button>
            </Paper>
          ))}
        </Stack>
      )}
    </Box>
  );
};
