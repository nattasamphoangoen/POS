export type UserRole = "superadmin" | "admin2" | "admin1" | "user";

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  isActive?: boolean;
  createdAt?: string;
}

export interface Category {
  id: number;
  name: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductOptionChoice {
  label: string;
  priceDelta: number;
  isDefault?: boolean;
  /** List of "GroupName::ChoiceLabel" keys that disable this choice when selected */
  disabledWhen?: string[];
}

export interface ProductOptionGroup {
  name: string;
  multiSelect: boolean;
  required: boolean;
  choices: ProductOptionChoice[];
  /** List of "GroupName::ChoiceLabel" keys that hide/disable this entire group when selected */
  disabledWhen?: string[];
}

export interface Product {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  optionsJson?: string | null;
  isAvailable: boolean;
}

export type PaymentMethodType =
  | "cash"
  | "promptpay"
  | "card"
  | "ewallet"
  | "transfer"
  | "other";

export interface PaymentMethod {
  id: number;
  code: string;
  name: string;
  type: PaymentMethodType;
  description?: string;
  isActive: boolean;
  displayOrder: number;
}

export interface CartItem {
  key: string;
  productId: number;
  productName: string;
  unitPrice: number;
  extraPrice?: number;
  quantity: number;
  sweetLevel: string;
  iceLevel: string;
  note?: string;
}

export interface CustomerDisplayItem {
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sweetLevel?: string;
  iceLevel?: string;
  options?: string;
  note?: string;
}

export interface CustomerDisplayState {
  mode: "idle" | "cart" | "payment" | "paid";
  queueNumber?: string;
  orderNumber?: string;
  items: CustomerDisplayItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  amountToPay?: number;
  changeAmount?: number;
  paymentMethodName?: string;
  paymentMethodType?: string;
  promptPayPayload?: string;
  originalQrImageUrl?: string;
  fallbackQrImageUrl?: string;
  accountName?: string;
  promptPayId?: string;
  message?: string;
  updatedAt: string;
}

export interface QrSettingItem {
  id: number;
  label: string;
  accountName?: string;
  promptPayId?: string;
  hasRawEmvPayload?: boolean;
  rawEmvPayload?: string;
  originalImageUrl?: string;
  isActive?: boolean;
  uploadedBy?: string;
  updatedAt: string;
}

export type QrSetting = QrSettingItem;

export interface ReportOverview {
  isOwner: boolean;
  todayRevenue: number;
  todayOrders: number;
  todayVsLastWeekPercent: number;
  monthRevenue: number;
  monthOrders: number;
  yearRevenue: number;
  yearOrders: number;
  totalRevenue: number;
  totalOrders: number;
  totalItemsSold: number;
  averageOrderValue: number;
  periodStart: string;
  periodEnd: string;
  periodRevenue: number;
  periodOrders: number;
  periodItemsSold: number;
  periodAverageOrderValue: number;
  periodDiscount: number;
  previousPeriodRevenue: number;
  revenueChangePercent: number;
  previousPeriodOrders: number;
  ordersChangePercent: number;
  cancelledOrdersCount: number;
  cancelledAmount: number;
}

export interface PaymentSummaryRow {
  methodName: string;
  methodType: string;
  transactionCount: number;
  totalAmount: number;
}

export interface ProductSoldRow {
  productId: number;
  productName: string;
  categoryName?: string;
  quantitySold: number;
  orderCount: number;
  totalRevenue: number;
  topOptions: string[];
}

export interface RevenuePeriodRow {
  period: string;
  label: string;
  hour?: number;
  orderCount: number;
  revenue: number;
  previousRevenue?: number;
  previousOrderCount?: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  staffName?: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  status: string;
  note?: string;
  createdAt: string;
  paidAt?: string;
  items: {
    productName: string;
    quantity: number;
    unitPrice?: number;
    lineTotal: number;
    sweetLevel?: string;
    iceLevel?: string;
    note?: string;
  }[];
  payments: {
    paymentMethodName: string;
    paymentMethodType?: string;
    amount: number;
    tenderedAmount?: number;
    changeAmount?: number;
    referenceNo?: string;
  }[];
}

export interface CompletedReceipt {
  id: number;
  queueNumber: string;
  orderNumber: string;
  staffName?: string;
  note?: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalChange: number;
  paidAt: string;
  items: {
    productName: string;
    unitPrice: number;
    quantity: number;
    sweetLevel?: string;
    iceLevel?: string;
    note?: string;
    lineTotal: number;
  }[];
  payments: {
    paymentMethodName: string;
    paymentMethodType: string;
    amount: number;
    tenderedAmount?: number;
    changeAmount?: number;
    referenceNo?: string;
  }[];
}
