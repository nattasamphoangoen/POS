import React, { useState } from "react";
import {
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import BlockIcon from "@mui/icons-material/Block";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import type { ProductOptionGroup } from "../../types/pos.types";

const PRESET_GROUPS: { label: string; group: ProductOptionGroup }[] = [
  {
    label: "+ รูปแบบ (ร้อน/เย็น/ปั่น)",
    group: {
      name: "รูปแบบเครื่องดื่ม",
      multiSelect: false,
      required: true,
      choices: [
        { label: "ร้อน", priceDelta: 0 },
        { label: "เย็น", priceDelta: 0 },
        { label: "ปั่น", priceDelta: 10 },
      ],
    },
  },
  {
    label: "+ ความหวาน (0-100%)",
    group: {
      name: "ระดับความหวาน",
      multiSelect: false,
      required: true,
      choices: [
        { label: "100% ปกติ", priceDelta: 0 },
        { label: "75%", priceDelta: 0 },
        { label: "50%", priceDelta: 0 },
        { label: "25%", priceDelta: 0 },
        { label: "0% ไม่หวาน", priceDelta: 0 },
      ],
    },
  },
  {
    label: "+ ชนิดนม",
    group: {
      name: "ชนิดนม",
      multiSelect: false,
      required: false,
      choices: [
        { label: "นมโค", priceDelta: 0 },
        { label: "นมโอ๊ต", priceDelta: 25 },
        { label: "นมอัลมอนด์", priceDelta: 25 },
      ],
    },
  },
  {
    label: "+ น้ำแข็ง",
    group: {
      name: "น้ำแข็ง",
      multiSelect: false,
      required: false,
      choices: [
        { label: "น้ำแข็งปกติ", priceDelta: 0 },
        { label: "น้ำแข็งน้อย", priceDelta: 0 },
        { label: "แยกน้ำแข็ง", priceDelta: 0 },
      ],
    },
  },
  {
    label: "+ ท็อปปิ้ง / เพิ่มช็อต",
    group: {
      name: "เพิ่มเติม / ท็อปปิ้ง",
      multiSelect: true,
      required: false,
      choices: [
        { label: "เพิ่มช็อตกาแฟ", priceDelta: 20 },
        { label: "เพิ่มโกโก้", priceDelta: 15 },
      ],
    },
  },
];

interface ProductOptionsEditorProps {
  groups: ProductOptionGroup[];
  onChange: (next: ProductOptionGroup[]) => void;
}

export const ProductOptionsEditor: React.FC<ProductOptionsEditorProps> = ({
  groups,
  onChange,
}) => {
  // Track which group/choice rule editor is expanded: "g-0" or "c-0-1"
  const [openRuleKey, setOpenRuleKey] = useState<string | null>(null);

  const addPreset = (group: ProductOptionGroup) => {
    const cloned: ProductOptionGroup = {
      ...group,
      choices: group.choices.map((c) => ({ ...c })),
    };

    // Smart default: if adding "น้ำแข็ง" and a "รูปแบบเครื่องดื่ม" group exists with ร้อน/ปั่น, auto-disable ice on ร้อน/ปั่น
    if (cloned.name === "น้ำแข็ง") {
      const tempGroup = groups.find((g) => /รูปแบบ|ร้อน|เย็น/i.test(g.name));
      if (tempGroup) {
        const autoRules = tempGroup.choices
          .filter((c) => /ร้อน|ปั่น|hot|frappe/i.test(c.label))
          .map((c) => `${tempGroup.name}::${c.label}`);
        if (autoRules.length > 0) {
          cloned.disabledWhen = autoRules;
        }
      }
    }

    onChange([...groups, cloned]);
  };

  const addEmptyGroup = () => {
    onChange([
      ...groups,
      {
        name: "ตัวเลือกเพิ่มเติม",
        multiSelect: false,
        required: false,
        choices: [{ label: "ตัวเลือก 1", priceDelta: 0 }],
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
      choices: [...g.choices, { label: "", priceDelta: 0 }],
    });
  };

  const updateChoice = (
    gIdx: number,
    cIdx: number,
    patch: Partial<{
      label: string;
      priceDelta: number;
      isDefault: boolean;
      disabledWhen: string[];
    }>,
  ) => {
    const g = groups[gIdx];
    updateGroup(gIdx, {
      choices: g.choices.map((c, i) => (i === cIdx ? { ...c, ...patch } : c)),
    });
  };

  const toggleDefaultChoice = (gIdx: number, cIdx: number) => {
    const g = groups[gIdx];
    const targetIsDefault = !g.choices[cIdx].isDefault;
    updateGroup(gIdx, {
      choices: g.choices.map((c, i) => {
        if (g.multiSelect) {
          return i === cIdx ? { ...c, isDefault: targetIsDefault } : c;
        }
        return { ...c, isDefault: i === cIdx ? targetIsDefault : false };
      }),
    });
  };

  const removeChoice = (gIdx: number, cIdx: number) => {
    const g = groups[gIdx];
    updateGroup(gIdx, {
      choices: g.choices.filter((_, i) => i !== cIdx),
    });
  };

  const getOtherChoices = (
    excludeGroupIdx: number,
  ): { key: string; display: string }[] => {
    const list: { key: string; display: string }[] = [];
    groups.forEach((g, idx) => {
      if (idx === excludeGroupIdx || !g.name.trim()) return;
      g.choices.forEach((c) => {
        if (!c.label.trim()) return;
        list.push({
          key: `${g.name.trim()}::${c.label.trim()}`,
          display: `${g.name.trim()}: ${c.label.trim()}`,
        });
      });
    });
    return list;
  };

  const toggleRuleInList = (
    current: string[] | undefined,
    ruleKey: string,
  ): string[] => {
    const arr = current || [];
    return arr.includes(ruleKey)
      ? arr.filter((k) => k !== ruleKey)
      : [...arr, ruleKey];
  };

  return (
    <Box>
      <Typography
        variant="subtitle2"
        color="primary"
        sx={{ fontWeight: 700, mb: 0.5 }}
      >
        กำหนดตัวเลือกเฉพาะของเมนูนี้ & เงื่อนไขห้ามเลือกคู่กัน
      </Typography>

      {/* Preset Quick Add Chips */}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mb: 1 }}>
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
        <Chip
          label="+ สร้างกลุ่มตัวเลือกเอง"
          color="primary"
          variant="outlined"
          clickable
          onClick={addEmptyGroup}
        />
      </Box>

      {groups.length === 0 ? (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mb: 0.5 }}
        >
          ยังไม่ได้กำหนดตัวเลือกเฉพาะ — คลิกปุ่มด้านบนเพื่อเพิ่มกลุ่มตัวเลือก
          เช่น ร้อน/เย็น, ความหวาน, ชนิดนม, น้ำแข็ง, เพิ่มช็อต
        </Typography>
      ) : (
        <Stack spacing={1}>
          {groups.map((group, gIdx) => {
            const otherChoices = getOtherChoices(gIdx);
            const groupRuleKey = `g-${gIdx}`;
            const groupRuleCount = group.disabledWhen?.length || 0;

            return (
              <Paper
                key={gIdx}
                variant="outlined"
                sx={{ p: 1, bgcolor: "#FAF8F5" }}
              >
                <Stack
                  direction="row"
                  spacing={0.5}
                  sx={{ alignItems: "center", mb: 0.75 }}
                >
                  <TextField
                    label="ชื่อกลุ่มตัวเลือก"
                    value={group.name}
                    onChange={(e) =>
                      updateGroup(gIdx, { name: e.target.value })
                    }
                    sx={{ flexGrow: 1 }}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={group.multiSelect}
                        onChange={(e) =>
                          updateGroup(gIdx, { multiSelect: e.target.checked })
                        }
                      />
                    }
                    label={
                      <Typography variant="caption">เลือกหลายอัน</Typography>
                    }
                    sx={{ mx: 0.5 }}
                  />
                  {otherChoices.length > 0 && (
                    <Tooltip title="ตั้งเงื่อนไขซ่อน/ปิดกลุ่มนี้เมื่อเลือกตัวเลือกอื่น (เช่น เลือกร้อน -> ซ่อนน้ำแข็ง)">
                      <Chip
                        icon={<BlockIcon />}
                        label={
                          groupRuleCount > 0
                            ? `เงื่อนไข (${groupRuleCount})`
                            : "เงื่อนไขกลุ่ม"
                        }
                        color={groupRuleCount > 0 ? "warning" : "default"}
                        variant={
                          openRuleKey === groupRuleKey || groupRuleCount > 0
                            ? "filled"
                            : "outlined"
                        }
                        clickable
                        onClick={() =>
                          setOpenRuleKey(
                            openRuleKey === groupRuleKey ? null : groupRuleKey,
                          )
                        }
                      />
                    </Tooltip>
                  )}
                  <IconButton
                    color="error"
                    size="small"
                    onClick={() => removeGroup(gIdx)}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Stack>

                {/* Group-level exclusion rule editor */}
                <Collapse in={openRuleKey === groupRuleKey}>
                  <Box
                    sx={{
                      p: 0.75,
                      mb: 0.75,
                      bgcolor: "#FFF3E0",
                      borderRadius: 1,
                      border: "1px solid #FFCC80",
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{ fontWeight: 700, display: "block", mb: 0.5 }}
                    >
                      ปิด/ซ่อนกลุ่ม "{group.name}" ทั้งหมด เมื่อลูกค้าเลือก:
                    </Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                      {otherChoices.map((oc) => {
                        const active = (group.disabledWhen || []).includes(
                          oc.key,
                        );
                        return (
                          <Chip
                            key={oc.key}
                            label={oc.display}
                            color={active ? "error" : "default"}
                            variant={active ? "filled" : "outlined"}
                            clickable
                            onClick={() =>
                              updateGroup(gIdx, {
                                disabledWhen: toggleRuleInList(
                                  group.disabledWhen,
                                  oc.key,
                                ),
                              })
                            }
                          />
                        );
                      })}
                    </Box>
                  </Box>
                </Collapse>

                {/* Choices */}
                <Stack spacing={0.5}>
                  {group.choices.map((choice, cIdx) => {
                    const choiceRuleKey = `c-${gIdx}-${cIdx}`;
                    const choiceRuleCount = choice.disabledWhen?.length || 0;
                    return (
                      <Box key={cIdx}>
                        <Stack
                          direction="row"
                          spacing={0.5}
                          sx={{ alignItems: "center" }}
                        >
                          <Tooltip
                            title={
                              choice.isDefault
                                ? "ค่าเริ่มต้น (Default) — คลิกเพื่อยกเลิก"
                                : "ตั้งเป็นค่าเริ่มต้น (Default)"
                            }
                          >
                            <IconButton
                              size="small"
                              color={choice.isDefault ? "warning" : "default"}
                              onClick={() => toggleDefaultChoice(gIdx, cIdx)}
                            >
                              {choice.isDefault ? (
                                <StarIcon fontSize="small" />
                              ) : (
                                <StarBorderIcon fontSize="small" />
                              )}
                            </IconButton>
                          </Tooltip>
                          <TextField
                            placeholder="ชื่อตัวเลือก (เช่น ร้อน, 25%, นมโอ๊ต, เพิ่มช็อต)"
                            value={choice.label}
                            onChange={(e) =>
                              updateChoice(gIdx, cIdx, {
                                label: e.target.value,
                              })
                            }
                            sx={{ flexGrow: 1 }}
                          />
                          <TextField
                            label="+ราคา"
                            type="number"
                            value={choice.priceDelta}
                            onChange={(e) =>
                              updateChoice(gIdx, cIdx, {
                                priceDelta: Math.max(
                                  0,
                                  Number(e.target.value) || 0,
                                ),
                              })
                            }
                            sx={{ width: 88 }}
                            slotProps={{ htmlInput: { min: 0 } }}
                          />
                          {otherChoices.length > 0 && (
                            <Tooltip title="ตั้งเงื่อนไขห้ามเลือกตัวเลือกย่อยนี้เมื่อเลือกตัวเลือกอื่น">
                              <IconButton
                                size="small"
                                color={
                                  choiceRuleCount > 0 ? "warning" : "default"
                                }
                                onClick={() =>
                                  setOpenRuleKey(
                                    openRuleKey === choiceRuleKey
                                      ? null
                                      : choiceRuleKey,
                                  )
                                }
                              >
                                <BlockIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => removeChoice(gIdx, cIdx)}
                            disabled={group.choices.length <= 1}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Stack>

                        {/* Choice-level exclusion rule editor */}
                        <Collapse in={openRuleKey === choiceRuleKey}>
                          <Box
                            sx={{
                              p: 0.75,
                              mt: 0.5,
                              bgcolor: "#FFF3E0",
                              borderRadius: 1,
                              border: "1px solid #FFCC80",
                            }}
                          >
                            <Typography
                              variant="caption"
                              sx={{
                                fontWeight: 700,
                                display: "block",
                                mb: 0.5,
                              }}
                            >
                              เมื่อเลือก "{choice.label || "ตัวเลือกนี้"}"
                              จะไม่สามารถเลือกคู่กับ:
                            </Typography>
                            <Box
                              sx={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 0.5,
                              }}
                            >
                              {otherChoices.map((oc) => {
                                const active = (
                                  choice.disabledWhen || []
                                ).includes(oc.key);
                                return (
                                  <Chip
                                    key={oc.key}
                                    label={oc.display}
                                    color={active ? "error" : "default"}
                                    variant={active ? "filled" : "outlined"}
                                    clickable
                                    onClick={() =>
                                      updateChoice(gIdx, cIdx, {
                                        disabledWhen: toggleRuleInList(
                                          choice.disabledWhen,
                                          oc.key,
                                        ),
                                      })
                                    }
                                  />
                                );
                              })}
                            </Box>
                          </Box>
                        </Collapse>
                      </Box>
                    );
                  })}
                </Stack>

                <Divider sx={{ my: 0.75 }} />
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => addChoice(gIdx)}
                >
                  เพิ่มตัวเลือกในกลุ่มนี้
                </Button>
              </Paper>
            );
          })}
        </Stack>
      )}
    </Box>
  );
};
