export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  description: string;
  details: string[];
  plating: string;
  baseMetal: string;
  stone: string;
  weightGrams: number;
  mrpInr: number;
  finalPriceInr: number;
  stock: number;
  imageUrl: string;
  imagePosition?: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isOffer: boolean;
  careNote: string;
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number;
  isActive?: boolean;
}

export interface CourierPartner {
  id: string;
  name: string;
  trackingUrlTemplate: string;
  isEnabled: boolean;
}

export interface StoreConfig {
  brandName: string;
  tagline: string;
  currency: 'INR';
  freeShippingThreshold: number;
  shippingChargeInr: number;
  gstEnabled: boolean;
  gstPercent: number;
  whatsappNumber: string;
  supportEmail: string;
  supportPhone: string;
  atelierAddress: string;
  upiEnabled: boolean;
  upiMerchantVpa: string;
  upiMerchantName: string;
  codEnabled: boolean;
  codFeeInr: number;
  codFreeThresholdInr: number;
  cardsEnabled: boolean;
  razorpayConfigured: boolean;
  upiMode: 'live-gateway' | 'direct-vpa';
  courierPartners: CourierPartner[];
  defaultCourierId: string;
}

export interface ShippingAddress {
  recipientName: string;
  phone: string;
  email?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface CartItem {
  productId: number;
  quantity: number;
  product: Product;
}

export type PaymentMethod = 'UPI' | 'CARD_NETBANKING' | 'COD';
export type UpiSubMethod = 'qr' | 'vpa' | 'intent';
export type PaymentStatus = 'PENDING' | 'AWAITING_VERIFICATION' | 'PAID' | 'FAILED' | 'COD_CONFIRMED';
export type OrderStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CRAFTING_DISPATCH' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface OrderPricing {
  subtotalInr: number;
  discountInr: number;
  taxableAmountInr: number;
  gstPercent: number;
  gstInr: number;
  shippingInr: number;
  codFeeInr: number;
  totalInr: number;
}

export interface OrderItem {
  productId: number;
  sku: string;
  name: string;
  plating: string;
  imageUrl: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface UpiPaymentSession {
  merchantVpa: string;
  merchantName: string;
  transactionRef: string;
  amountInr: number;
  upiUri: string;
  appLinks: {
    gpay: string;
    phonepe: string;
    paytm: string;
    bhim: string;
  };
  qrDataUrl: string;
  expiresAt: string;
  payerVpa?: string | null;
  utrNumber?: string | null;
  verifiedAt?: string | null;
  gatewayMode: 'sandbox-preview' | 'live-razorpay' | 'direct-vpa';
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  pricing: OrderPricing;
  couponCode: string | null;
  shippingAddress: ShippingAddress;
  notes?: string;
  paymentMethod: PaymentMethod;
  upiSubMethod?: UpiSubMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  upiSession?: UpiPaymentSession;
  utrNumber?: string | null;
  courierPartner?: string | null;
  trackingNumber?: string | null;
  courierTrackingUrl?: string | null;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
}

export type AppRoute =
  | 'home'
  | 'shop'
  | 'product'
  | 'checkout'
  | 'orders'
  | 'about'
  | 'contact'
  | 'faq'
  | 'shipping'
  | 'returns'
  | 'privacy'
  | 'terms'
  | 'admin';

export interface RouteState {
  route: AppRoute;
  category?: string;
  filter?: 'all' | 'new' | 'bestsellers' | 'offers' | 'featured';
  query?: string;
  slug?: string;
  orderNumber?: string;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  ctaText: string;
  imageUrl: string;
  couponCode?: string;
  placement: 'hero' | 'announcement';
  isActive: boolean;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  email?: string;
  city: string;
  orderCount: number;
  totalSpentInr: number;
  lastOrderAt: string;
}

export interface SalesPoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface AdminOverview {
  kpis: {
    totalSalesInr: number;
    upiRevenueInr: number;
    totalOrders: number;
    totalCustomers: number;
    activeProducts: number;
    totalProducts: number;
    pendingOrders: number;
    pendingUpiCount: number;
    deliveredOrders: number;
    cancelledOrders: number;
    openMessages: number;
  };
  salesSeries: SalesPoint[];
  lowStockProducts: Product[];
}
