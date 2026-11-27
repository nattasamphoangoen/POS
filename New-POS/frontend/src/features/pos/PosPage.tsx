import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Divider,
  FormControlLabel,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteOutlineIcon from "@mui/icons-material/Delete";
import PaymentIcon from "@mui/icons-material/Payment";
import TvIcon from "@mui/icons-material/Tv";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import PrintIcon from "@mui/icons-material/Print";
import { api, formatBaht } from "../../services/api";
import type {
  CartItem,
  Category,
  CompletedReceipt,
  PaymentMethod,
  Product,
} from "../../types/pos.types";
import { CheckoutDialog } from "./CheckoutDialog";
import {
  DrinkOptionDialog,
  parseProductOptions,
  type DrinkCustomization,
} from "./DrinkOptionDialog";
import { ReceiptDialog } from "./ReceiptDialog";
import { printReceiptAuto } from "./printReceipt";

const isAddonProduct = (p: Product) =>
  /ท็อปปิ้ง|เพิ่มเติม|addon/i.test(p.categoryName);
const isBakeryOrFood = (p: Product) =>
  /เบเกอรี่|ขนม|อาหาร|เค้ก|ครัวซองต์|ท็อปปิ้ง|เพิ่มเติม|bakery|food|addon/i.test(
    `${p.categoryName} ${p.name}`,
  );

const CART_STORAGE_KEY = "pos_draft_cart";

interface DraftCart {
  cart: CartItem[];
  discount: number;
  orderNote: string;
}

const loadDraftCart = (): DraftCart => {
  try {
    const raw = sessionStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { cart: [], discount: 0, orderNote: "" };
    const parsed = JSON.parse(raw) as Partial<DraftCart>;
    return {
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      discount: typeof parsed.discount === "number" ? parsed.discount : 0,
      orderNote: typeof parsed.orderNote === "string" ? parsed.orderNote : "",
    };
  } catch {
    return { cart: [], discount: 0, orderNote: "" };
  }
};

export const PosPage: React.FC = () => {
  const initialDraft = useMemo(() => loadDraftCart(), []);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number>(0);
  const [search, setSearch] = useState("");
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(
    null,
  );
  const [queueNumber, setQueueNumber] = useState<string>("Q001");
  const [completedReceipt, setCompletedReceipt] =
    useState<CompletedReceipt | null>(null);
  const [lastReceipt, setLastReceipt] = useState<CompletedReceipt | null>(null);
  const [autoPrint, setAutoPrint] = useState<boolean>(
    () => localStorage.getItem("pos_auto_print") !== "false",
  );

  const [cart, setCart] = useState<CartItem[]>(initialDraft.cart);
  const [discount, setDiscount] = useState<number>(initialDraft.discount);
  const [orderNote, setOrderNote] = useState(initialDraft.orderNote);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toast, setToast] = useState<string>("");

  useEffect(() => {
    if (cart.length === 0 && discount === 0 && !orderNote) {
      sessionStorage.removeItem(CART_STORAGE_KEY);
    } else {
      sessionStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ cart, discount, orderNote }),
      );
    }
  }, [cart, discount, orderNote]);

  const fetchNextQueue = () => {
    api
      .get<{ queueNumber: string }>("/orders/next-queue")
      .then((res) => setQueueNumber(res.data.queueNumber))
      .catch(() => {});
  };

  useEffect(() => {
    Promise.all([
      api.get<Category[]>("/catalog/categories"),
      api.get<Product[]>("/catalog/products"),
      api.get<PaymentMethod[]>("/paymentmethods"),
    ])
      .then(([catRes, prodRes, pmRes]) => {
        setCategories(catRes.data);
        setProducts(prodRes.data);
        setPaymentMethods(pmRes.data);
      })
      .catch(() => {
        setToast(
          "ไม่สามารถโหลดรายการเมนูได้ กรุณาตรวจสอบว่า Backend ทำงานอยู่",
        );
      });
    fetchNextQueue();
  }, []);

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        selectedCategory === 0 || p.categoryId === selectedCategory;
      const matchSearch =
        !keyword ||
        p.name.toLowerCase().includes(keyword) ||
        (p.categoryName && p.categoryName.toLowerCase().includes(keyword)) ||
        (p.description && p.description.toLowerCase().includes(keyword));
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, search]);

  const subtotal = useMemo(
    () => cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
    [cart],
  );
  const totalAmount = useMemo(
    () => Math.max(0, subtotal - (discount || 0)),
    [subtotal, discount],
  );

  // Sync live cart to Customer Counter Monitor
  const syncCartToMonitor = (nextCart: CartItem[], nextDiscount = discount) => {
    const nextSub = nextCart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const nextTotal = Math.max(0, nextSub - (nextDiscount || 0));
    if (nextCart.length === 0) {
      api.post("/customerdisplay/reset").catch(() => {});
      return;
    }
    api
      .post("/customerdisplay/push", {
        mode: "cart",
        queueNumber,
        items: nextCart.map((c) => ({
          productName: c.productName,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          lineTotal: c.unitPrice * c.quantity,
          sweetLevel: c.sweetLevel,
          iceLevel: c.iceLevel,
          note: c.note,
        })),
        subtotal: nextSub,
        discount: nextDiscount || 0,
        totalAmount: nextTotal,
        paidAmount: 0,
        remainingAmount: nextTotal,
        generatePromptPayQr: false,
      })
      .catch(() => {});
  };

  const availableAddons = useMemo(
    () => products.filter(isAddonProduct),
    [products],
  );

  const addToCartWithOptions = (product: Product, opts: DrinkCustomization) => {
    const addonNote =
      opts.addons.length > 0
        ? `+ ${opts.addons.map((a) => a.name).join(", ")}`
        : "";
    const combinedNote = [addonNote, opts.note].filter(Boolean).join(" • ");
    const effectiveUnitPrice = product.price + (opts.extraPrice || 0);
    const key = `${product.id}|${effectiveUnitPrice}|${opts.sweetLevel}|${opts.iceLevel}|${combinedNote}`;

    setCart((prev) => {
      let next = [...prev];
      const idx = next.findIndex((i) => i.key === key);
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          quantity: next[idx].quantity + opts.quantity,
        };
      } else {
        next.push({
          key,
          productId: product.id,
          productName: product.name,
          unitPrice: effectiveUnitPrice,
          extraPrice: opts.extraPrice || 0,
          quantity: opts.quantity,
          sweetLevel: opts.sweetLevel,
          iceLevel: opts.iceLevel,
          note: combinedNote || undefined,
        });
      }

      // Add selected fallback add-ons as linked items so pricing and sales reports stay 100% accurate
      for (const addon of opts.addons) {
        const addonKey = `addon|${addon.id}|for|${product.id}`;
        const aIdx = next.findIndex((i) => i.key === addonKey);
        if (aIdx >= 0) {
          next[aIdx] = {
            ...next[aIdx],
            quantity: next[aIdx].quantity + opts.quantity,
          };
        } else {
          next.push({
            key: addonKey,
            productId: addon.id,
            productName: `+ ${addon.name}`,
            unitPrice: addon.price,
            extraPrice: 0,
            quantity: opts.quantity,
            sweetLevel: "",
            iceLevel: "",
            note: `สำหรับ ${product.name}`,
          });
        }
      }

      syncCartToMonitor(next);
      return next;
    });
  };

  const handleProductClick = (product: Product) => {
    const hasCustomOptions =
      parseProductOptions(product.optionsJson).length > 0;
    if (!hasCustomOptions && isBakeryOrFood(product)) {
      addToCartWithOptions(product, {
        quantity: 1,
        sweetLevel: "",
        iceLevel: "",
        note: "",
        extraPrice: 0,
        addons: [],
      });
    } else {
      setCustomizingProduct(product);
    }
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) => {
      const next = prev
        .map((item) =>
          item.key === key
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0);
      syncCartToMonitor(next);
      return next;
    });
  };

  const clearCart = () => {
    setCart([]);
    setDiscount(0);
    setOrderNote("");
    api.post("/customerdisplay/reset").catch(() => {});
  };

  const handleCheckoutDone = (receipt: CompletedReceipt) => {
    setCheckoutOpen(false);
    setCart([]);
    setDiscount(0);
    setOrderNote("");
    setLastReceipt(receipt);
    fetchNextQueue();
    setToast(
      `ชำระเงินสำเร็จ! คิว ${receipt.queueNumber} (${receipt.orderNumber})` +
        (receipt.totalChange > 0
          ? ` • เงินทอน ${formatBaht(receipt.totalChange)}`
          : ""),
    );

    if (autoPrint) {
      printReceiptAuto(receipt);
      // Automatically reset customer display to welcome screen after 5 seconds
      setTimeout(() => {
        api.post("/customerdisplay/reset").catch(() => {});
      }, 5000);
    } else {
      setCompletedReceipt(receipt);
    }
  };

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", lg: "1.7fr 1fr" },
        gap: 1,
      }}
    >
      {/* Left: Menu Selection */}
      <Paper sx={{ p: 1 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={0.5}
          sx={{ alignItems: "center", mb: 0.5 }}
        >
          <TextField
            placeholder="ค้นหาเมนูเครื่องดื่ม / เบเกอรี่..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flexGrow: 1, width: { xs: "100%", sm: "auto" } }}
          />
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<TvIcon />}
            onClick={() =>
              window.open(
                "/customer-display",
                "CustomerDisplayWindow",
                "width=1024,height=768",
              )
            }
          >
            เปิดจอฝั่งลูกค้า
          </Button>
        </Stack>

        <Tabs
          value={selectedCategory}
          onChange={(_, v) => setSelectedCategory(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ minHeight: 34, mb: 0.5 }}
        >
          <Tab label="ทั้งหมด" value={0} sx={{ minHeight: 34, py: 0.5 }} />
          {categories.map((c) => (
            <Tab
              key={c.id}
              label={c.name}
              value={c.id}
              sx={{ minHeight: 34, py: 0.5 }}
            />
          ))}
        </Tabs>

        {/* Product Grid */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
            gap: 0.75,
            maxHeight: "calc(100vh - 185px)",
            overflowY: "auto",
          }}
        >
          {filteredProducts.map((p) => (
            <Card
              key={p.id}
              variant="outlined"
              sx={{ "&:hover": { borderColor: "primary.main", boxShadow: 1 } }}
            >
              <CardActionArea
                onClick={() => handleProductClick(p)}
                sx={{ height: "100%" }}
              >
                <CardContent sx={{ p: 1 }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    noWrap
                    sx={{ display: "block" }}
                  >
                    {p.categoryName}
                  </Typography>
                  <Typography
                    variant="subtitle2"
                    sx={{ fontWeight: 700, minHeight: 38, lineHeight: 1.25 }}
                  >
                    {p.name}
                  </Typography>
                  <Typography
                    variant="subtitle1"
                    color="primary"
                    sx={{ fontWeight: 700, mt: 0.5 }}
                  >
                    {formatBaht(p.price)}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      </Paper>

      {/* Right: Cart & Checkout */}
      <Paper
        sx={{
          p: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: "calc(100vh - 80px)",
        }}
      >
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            justifyContent: "space-between",
            mb: 0.5,
          }}
        >
          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              รายการสั่งซื้อ ({cart.reduce((s, c) => s + c.quantity, 0)}{" "}
              แก้ว/ชิ้น)
            </Typography>
            <Chip
              label={`คิว ${queueNumber}`}
              color="secondary"
              sx={{ fontWeight: 700 }}
            />
          </Stack>
          <Button
            color="inherit"
            startIcon={<RestartAltIcon />}
            onClick={clearCart}
            disabled={cart.length === 0}
          >
            ล้างรายการ
          </Button>
        </Stack>
        <Divider sx={{ mb: 0.5 }} />

        <Box
          sx={{
            flexGrow: 1,
            overflowY: "auto",
            maxHeight: "calc(100vh - 340px)",
          }}
        >
          {cart.length === 0 ? (
            <Box sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>
              <Typography variant="body2">ยังไม่มีรายการในตะกร้า</Typography>
              <Typography variant="caption">
                คลิกเลือกเมนูทางด้านซ้ายเพื่อเพิ่มรายการ
              </Typography>
            </Box>
          ) : (
            <Stack spacing={0.5}>
              {cart.map((item) => (
                <Paper key={item.key} variant="outlined" sx={{ p: 0.75 }}>
                  <Stack
                    direction="row"
                    sx={{
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Box sx={{ minWidth: 0, pr: 0.5 }}>
                      <Typography
                        variant="body2"
                        noWrap
                        sx={{ fontWeight: 700 }}
                      >
                        {item.productName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {[
                          item.sweetLevel,
                          item.iceLevel,
                          item.note,
                          formatBaht(item.unitPrice),
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </Typography>
                    </Box>
                    <Stack
                      direction="row"
                      spacing={0.25}
                      sx={{ alignItems: "center" }}
                    >
                      <IconButton onClick={() => updateQty(item.key, -1)}>
                        <RemoveIcon fontSize="small" />
                      </IconButton>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 700,
                          minWidth: 22,
                          textAlign: "center",
                        }}
                      >
                        {item.quantity}
                      </Typography>
                      <IconButton onClick={() => updateQty(item.key, 1)}>
                        <AddIcon fontSize="small" />
                      </IconButton>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 700,
                          minWidth: 68,
                          textAlign: "right",
                        }}
                      >
                        {formatBaht(item.unitPrice * item.quantity)}
                      </Typography>
                      <IconButton
                        color="error"
                        onClick={() => updateQty(item.key, -item.quantity)}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </Box>

        <Divider sx={{ my: 1 }} />

        <Stack spacing={0.75}>
          <Box
            sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.5 }}
          >
            <TextField
              label="ส่วนลด (บาท)"
              type="number"
              value={discount}
              onChange={(e) => {
                const v = Math.max(0, Number(e.target.value) || 0);
                setDiscount(v);
                syncCartToMonitor(cart, v);
              }}
              slotProps={{ htmlInput: { min: 0 } }}
            />
            <TextField
              label="หมายเหตุออเดอร์"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
            />
          </Box>

          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Typography variant="body2" color="text.secondary">
              ยอดรวมย่อย
            </Typography>
            <Typography variant="body2">{formatBaht(subtotal)}</Typography>
          </Stack>
          {discount > 0 && (
            <Stack direction="row" sx={{ justifyContent: "space-between" }}>
              <Typography variant="body2" color="error">
                ส่วนลด
              </Typography>
              <Typography variant="body2" color="error">
                -{formatBaht(discount)}
              </Typography>
            </Stack>
          )}
          <Stack
            direction="row"
            sx={{ alignItems: "center", justifyContent: "space-between" }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              ยอดสุทธิ
            </Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700 }}>
              {formatBaht(totalAmount)}
            </Typography>
          </Stack>

          <Stack
            direction="row"
            sx={{ alignItems: "center", justifyContent: "space-between" }}
          >
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={autoPrint}
                  onChange={(e) => {
                    setAutoPrint(e.target.checked);
                    localStorage.setItem(
                      "pos_auto_print",
                      String(e.target.checked),
                    );
                  }}
                />
              }
              label={
                <Typography variant="caption">
                  พิมพ์ใบเสร็จอัตโนมัติ (Auto Print)
                </Typography>
              }
            />
            {lastReceipt && (
              <Button
                variant="text"
                color="secondary"
                startIcon={<PrintIcon />}
                onClick={() => printReceiptAuto(lastReceipt)}
              >
                พิมพ์ซ้ำ ({lastReceipt.queueNumber})
              </Button>
            )}
          </Stack>

          <Button
            variant="contained"
            color="primary"
            fullWidth
            size="medium"
            startIcon={<PaymentIcon />}
            disabled={cart.length === 0}
            onClick={() => setCheckoutOpen(true)}
            sx={{ py: 1, fontSize: "1rem" }}
          >
            ชำระเงิน / แสดง QR ฝั่งลูกค้า
          </Button>
        </Stack>
      </Paper>

      <DrinkOptionDialog
        product={customizingProduct}
        availableAddons={availableAddons}
        onClose={() => setCustomizingProduct(null)}
        onConfirm={(prod, opts) => {
          addToCartWithOptions(prod, opts);
          setCustomizingProduct(null);
        }}
      />

      <CheckoutDialog
        open={checkoutOpen}
        onClose={() => {
          setCheckoutOpen(false);
          syncCartToMonitor(cart, discount);
        }}
        queueNumber={queueNumber}
        cart={cart}
        subtotal={subtotal}
        discount={discount}
        totalAmount={totalAmount}
        orderNote={orderNote}
        paymentMethods={paymentMethods}
        onCompleted={handleCheckoutDone}
      />

      <ReceiptDialog
        receipt={completedReceipt}
        onClose={() => {
          setCompletedReceipt(null);
          api.post("/customerdisplay/reset").catch(() => {});
        }}
      />

      <Snackbar
        open={!!toast}
        autoHideDuration={4000}
        onClose={() => setToast("")}
      >
        <Alert severity="success" variant="filled" onClose={() => setToast("")}>
          {toast}
        </Alert>
      </Snackbar>
    </Box>
  );
};
