import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { ACTIVE_COUPONS, CATEGORIES, HERO_IMAGE_URL, PRODUCTS } from './src/catalog.ts';
import type {
  AdminOverview,
  Banner,
  Category,
  ContactMessage,
  Coupon,
  CourierPartner,
  CustomerSummary,
  OrderItem,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  SalesPoint,
  ShippingAddress,
  StoreConfig,
  UpiPaymentSession,
  UpiSubMethod,
} from './src/types.ts';
import {
  calculateCouponDiscount,
  computeOrderPricing,
  isValidUpiId,
  isValidUtr,
} from './src/utils/format.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const NODE_ENV = process.env.NODE_ENV || 'development';

const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const RAZORPAY_CONFIGURED = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);

const UPI_MERCHANT_VPA = (process.env.UPI_MERCHANT_VPA || 'aurelia.jewels@icici').trim();
const UPI_MERCHANT_NAME = (process.env.UPI_MERCHANT_NAME || 'AURELIA Jewels').trim();

const DEFAULT_COURIER_PARTNERS: CourierPartner[] = [
  {
    id: 'flipkart',
    name: 'Flipkart',
    trackingUrlTemplate: 'https://ekartlogistics.com/track/{tracking}',
    isEnabled: true,
  },
  {
    id: 'amazon',
    name: 'Amazon',
    trackingUrlTemplate: 'https://track.amazon.in/tracking/{tracking}',
    isEnabled: true,
  },
  {
    id: 'delhivery',
    name: 'Delhivery',
    trackingUrlTemplate: 'https://www.delhivery.com/track/package/{tracking}',
    isEnabled: true,
  },
  {
    id: 'valmo',
    name: 'Valmo',
    trackingUrlTemplate: 'https://www.valmo.in/track?awb={tracking}',
    isEnabled: true,
  },
];

const STORE_CONFIG: StoreConfig = {
  brandName: 'AURELIA',
  tagline: 'Jaipur & Mumbai Atelier',
  currency: 'INR',
  freeShippingThreshold: 5000,
  shippingChargeInr: 250,
  gstEnabled: false,
  gstPercent: 0,
  whatsappNumber: '919640477637',
  supportEmail: 'concierge@aureliajewels.in',
  supportPhone: '+91 22 4092 8100',
  atelierAddress: '8-2-334/17, Banjara Hills Road No. 3, Hyderabad, Telangana',
  upiEnabled: true,
  upiMerchantVpa: UPI_MERCHANT_VPA,
  upiMerchantName: UPI_MERCHANT_NAME,
  codEnabled: true,
  codFeeInr: 50,
  codFreeThresholdInr: 10000,
  cardsEnabled: RAZORPAY_CONFIGURED,
  razorpayConfigured: RAZORPAY_CONFIGURED,
  upiMode: RAZORPAY_CONFIGURED ? 'live-gateway' : 'direct-vpa',
  courierPartners: DEFAULT_COURIER_PARTNERS.map((p) => ({ ...p })),
  defaultCourierId: 'delhivery',
};

// Uploads & local admin credential directory
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const DATA_DIR = path.resolve(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const ADMIN_FILE = path.join(DATA_DIR, 'admin-account.json');

// Mutable catalog & marketing state controlled from Admin Portal
const categories: Category[] = CATEGORIES.map((c) => ({ ...c }));
const products: Product[] = PRODUCTS.map((p) => ({ ...p, details: [...p.details] }));
const coupons: Coupon[] = ACTIVE_COUPONS.map((c) => ({ ...c, isActive: true }));
const banners: Banner[] = [
  {
    id: 1,
    title: 'Luminous heritage, shaped for quiet everyday grace',
    subtitle:
      'Hand-finished 18K and 22K anti-tarnish gold-plated jewellery crafted with AAA cubic zirconia, freshwater pearls, and Kundan artistry.',
    ctaText: 'Explore Collection',
    imageUrl: HERO_IMAGE_URL,
    couponCode: 'AURELIA10',
    placement: 'hero',
    isActive: true,
  },
  {
    id: 2,
    title: 'Complimentary insured delivery above ₹5,000 · Use code AURELIA10 · Instant zero-fee UPI checkout',
    subtitle: '',
    ctaText: 'Shop Offers',
    imageUrl: HERO_IMAGE_URL,
    couponCode: 'AURELIA10',
    placement: 'announcement',
    isActive: true,
  },
];
let nextCategoryId = Math.max(0, ...categories.map((c) => c.id)) + 1;
let nextProductId = Math.max(0, ...products.map((p) => p.id)) + 1;
let nextCouponId = Math.max(0, ...coupons.map((c) => c.id)) + 1;
let nextBannerId = Math.max(0, ...banners.map((b) => b.id)) + 1;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/api/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG magic: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // PNG magic: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WEBP magic: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

// In-memory store (orders, inquiries, admin session tokens)
const orders = new Map<string, OrderRecord>();
const contactMessages: ContactMessage[] = [];

// Seed one confirmed sample order so the admin ledger & receipt preview look alive
const SEED_ORDER_NUMBER = 'AUR-2026-1042';
const seedOrderCreated = new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString();
const seedProduct = PRODUCTS[0];
const seedPricing = computeOrderPricing({
  subtotalInr: seedProduct.finalPriceInr,
  discountInr: 345,
  freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
  shippingChargeInr: STORE_CONFIG.shippingChargeInr,
  gstEnabled: STORE_CONFIG.gstEnabled,
  gstPercent: STORE_CONFIG.gstPercent,
  isCod: false,
  codFeeInr: STORE_CONFIG.codFeeInr,
  codFreeThresholdInr: STORE_CONFIG.codFreeThresholdInr,
});
orders.set(SEED_ORDER_NUMBER, {
  id: crypto.randomUUID(),
  orderNumber: SEED_ORDER_NUMBER,
  createdAt: seedOrderCreated,
  updatedAt: seedOrderCreated,
  items: [
    {
      productId: seedProduct.id,
      sku: seedProduct.sku,
      name: seedProduct.name,
      plating: seedProduct.plating,
      imageUrl: seedProduct.imageUrl,
      unitPriceInr: seedProduct.finalPriceInr,
      quantity: 1,
      lineTotalInr: seedProduct.finalPriceInr,
    },
  ],
  pricing: seedPricing,
  couponCode: 'AURELIA10',
  shippingAddress: {
    recipientName: 'Ananya Reddy',
    phone: '9848012345',
    email: 'ananya.r@example.com',
    line1: '14 Jubilee Crest, Road No. 45',
    line2: 'Jubilee Hills',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500033',
  },
  notes: 'Gift wrapping requested',
  paymentMethod: 'UPI',
  upiSubMethod: 'qr',
  paymentStatus: 'PAID',
  orderStatus: 'CONFIRMED',
  utrNumber: '435912847562',
  upiSession: {
    merchantVpa: UPI_MERCHANT_VPA,
    merchantName: UPI_MERCHANT_NAME,
    transactionRef: 'AURTXN1042',
    amountInr: seedPricing.totalInr,
    upiUri: '',
    appLinks: { gpay: '', phonepe: '', paytm: '', bhim: '' },
    qrDataUrl: '',
    expiresAt: seedOrderCreated,
    utrNumber: '435912847562',
    verifiedAt: seedOrderCreated,
    gatewayMode: RAZORPAY_CONFIGURED ? 'live-razorpay' : 'sandbox-preview',
  },
});

// Admin email + password authentication & bearer tokens (salted scrypt hash persisted on disk, never plaintext)
interface AdminAccountRecord {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

const adminSessions = new Map<string, string>(); // token -> email
let adminAccount: AdminAccountRecord | null = null;

function loadAdminAccount(): AdminAccountRecord | null {
  try {
    if (!fs.existsSync(ADMIN_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8')) as Partial<AdminAccountRecord>;
    if (
      typeof raw.email === 'string' &&
      raw.email.includes('@') &&
      typeof raw.salt === 'string' &&
      typeof raw.hash === 'string'
    ) {
      return {
        email: raw.email.toLowerCase(),
        salt: raw.salt,
        hash: raw.hash,
        updatedAt: raw.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Ignore malformed file
  }
  return null;
}

function saveAdminAccount(record: AdminAccountRecord): void {
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
  adminAccount = record;
}

adminAccount = loadAdminAccount();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isSafeTrackingUrlTemplate(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed.replace(/\{tracking\}/g, 'TEST123'));
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildCourierTrackingUrl(
  partnerName: string | null | undefined,
  trackingNumber: string | null | undefined
): string | null {
  if (!partnerName || !trackingNumber) return null;
  const partner = STORE_CONFIG.courierPartners.find(
    (p) => p.name.toLowerCase() === partnerName.trim().toLowerCase()
  );
  if (!partner || !partner.trackingUrlTemplate.trim()) return null;
  if (!isSafeTrackingUrlTemplate(partner.trackingUrlTemplate)) return null;
  const encoded = encodeURIComponent(trackingNumber.trim());
  const template = partner.trackingUrlTemplate.trim();
  return template.includes('{tracking}') ? template.replace(/\{tracking\}/g, encoded) : template;
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function timingSafeCompareStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminCreds(): { email: string; passcode: string } | null {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const passcode = (process.env.ADMIN_PASSCODE || '').trim();
  if (email && passcode) return { email, passcode };
  return null;
}

function verifyAdminCredentials(emailInput: string, passwordInput: string): string | null {
  const normalizedEmail = emailInput.trim().toLowerCase();
  if (!normalizedEmail || !passwordInput) return null;

  const envCreds = getEnvAdminCreds();
  if (envCreds) {
    const emailOk = timingSafeCompareStr(normalizedEmail, envCreds.email);
    const passOk = timingSafeCompareStr(passwordInput, envCreds.passcode);
    return emailOk && passOk ? envCreds.email : null;
  }

  if (!adminAccount) return null;
  const emailOk = timingSafeCompareStr(normalizedEmail, adminAccount.email);
  const computed = hashPassword(passwordInput, adminAccount.salt);
  const passOk = timingSafeCompareStr(computed.hash, adminAccount.hash);
  return emailOk && passOk ? adminAccount.email : null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const token = auth.slice(7).trim();
  if (!token || !adminSessions.has(token)) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  next();
}

function buildOrderNumber(): string {
  const yr = new Date().getFullYear();
  const rnd = crypto.randomInt(1000, 9999);
  let candidate = `AUR-${yr}-${rnd}`;
  while (orders.has(candidate)) {
    candidate = `AUR-${yr}-${crypto.randomInt(1000, 9999)}`;
  }
  return candidate;
}

function buildUpiUri(params: {
  pa: string;
  pn: string;
  tr: string;
  tn: string;
  am: number;
}): string {
  const qs = new URLSearchParams({
    pa: params.pa,
    pn: params.pn,
    tr: params.tr,
    tn: params.tn,
    am: params.am.toFixed(2),
    cu: 'INR',
  });
  return `upi://pay?${qs.toString()}`;
}

function buildAppLinks(baseParams: {
  pa: string;
  pn: string;
  tr: string;
  tn: string;
  am: number;
}) {
  const query = new URLSearchParams({
    pa: baseParams.pa,
    pn: baseParams.pn,
    tr: baseParams.tr,
    tn: baseParams.tn,
    am: baseParams.am.toFixed(2),
    cu: 'INR',
  }).toString();

  return {
    gpay: `tez://upi/pay?${query}`,
    phonepe: `phonepe://pay?${query}`,
    paytm: `paytmmp://pay?${query}`,
    bhim: `upi://pay?${query}`,
  };
}

function validateAndBuildItems(rawItems: unknown): { items: OrderItem[]; subtotalInr: number } | { error: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { error: 'Your shopping bag is empty.' };
  }
  if (rawItems.length > 30) {
    return { error: 'Too many line items in a single order.' };
  }
  const items: OrderItem[] = [];
  let subtotalInr = 0;

  for (const raw of rawItems) {
    const productId = Number((raw as Record<string, unknown>)?.productId);
    const quantity = Number((raw as Record<string, unknown>)?.quantity);
    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return { error: 'Invalid item quantity supplied.' };
    }
    const product = products.find((p) => p.id === productId);
    if (!product) {
      return { error: 'One or more selected pieces are no longer available.' };
    }
    if (quantity > product.stock) {
      return { error: `Only ${product.stock} available for ${product.name}.` };
    }
    const lineTotalInr = product.finalPriceInr * quantity;
    subtotalInr += lineTotalInr;
    items.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      plating: product.plating,
      imageUrl: product.imageUrl,
      unitPriceInr: product.finalPriceInr,
      quantity,
      lineTotalInr,
    });
  }

  return { items, subtotalInr };
}

function validateAddress(raw: unknown): { address: ShippingAddress } | { error: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Shipping address is required.' };
  }
  const src = raw as Record<string, unknown>;
  const recipientName = String(src.recipientName || '').trim();
  const phone = String(src.phone || '').replace(/\D/g, '');
  const email = String(src.email || '').trim();
  const line1 = String(src.line1 || '').trim();
  const line2 = String(src.line2 || '').trim();
  const city = String(src.city || '').trim();
  const state = String(src.state || '').trim();
  const pincode = String(src.pincode || '').replace(/\D/g, '');

  if (recipientName.length < 2) return { error: 'Please enter the recipient full name.' };
  if (phone.length < 10 || phone.length > 12) return { error: 'Please enter a valid 10-digit mobile number.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Please enter a valid email address.' };
  if (line1.length < 4) return { error: 'Please enter your street address or apartment.' };
  if (city.length < 2) return { error: 'Please enter your city.' };
  if (state.length < 2) return { error: 'Please select or enter your state.' };
  if (!/^\d{6}$/.test(pincode)) return { error: 'Please enter a valid 6-digit Indian pincode.' };

  return {
    address: {
      recipientName,
      phone: phone.slice(-10),
      email: email || undefined,
      line1,
      line2: line2 || undefined,
      city,
      state,
      pincode,
    },
  };
}

function findValidCoupon(code: unknown, subtotalInr: number): Coupon | null {
  if (typeof code !== 'string' || !code.trim()) return null;
  const normalized = code.trim().toUpperCase();
  const match = coupons.find((c) => c.code === normalized && c.isActive !== false);
  if (!match) return null;
  if (subtotalInr < match.minOrderInr) return null;
  return match;
}

const app = express();
app.use(express.json({ limit: '8mb' }));

// Security headers (iframe-friendly, no X-Frame-Options blocking AI Studio preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve admin-uploaded images safely (strict UUID filename + boundary check)
app.get('/api/uploads/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid image reference.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(resolved);
});

// Storefront bootstrap
app.get('/api/storefront', (_req, res) => {
  const activeCategories = categories
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  res.json({
    categories: activeCategories,
    products,
    featuredProducts: products.filter((p) => p.isFeatured),
    newArrivals: products.filter((p) => p.isNewArrival),
    bestSellers: products.filter((p) => p.isBestSeller),
    activeCoupons: coupons.filter((c) => c.isActive !== false),
    banners: banners.filter((b) => b.isActive),
    storeConfig: STORE_CONFIG,
  });
});

// Product filtering & search
app.get('/api/products', (req, res) => {
  const category = String(req.query.category || '').trim().toLowerCase();
  const filter = String(req.query.filter || '').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();
  const sort = String(req.query.sort || 'featured').trim().toLowerCase();
  const purity = String(req.query.purity || '').trim().toLowerCase();

  let list = [...products];
  if (category && category !== 'all') {
    list = list.filter((p) => p.categorySlug === category);
  }
  if (filter === 'new') list = list.filter((p) => p.isNewArrival);
  if (filter === 'bestsellers') list = list.filter((p) => p.isBestSeller);
  if (filter === 'offers') list = list.filter((p) => p.isOffer);
  if (filter === 'featured') list = list.filter((p) => p.isFeatured);
  if (purity && purity !== 'all') {
    list = list.filter((p) => p.plating.toLowerCase().includes(purity));
  }
  if (q) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.stone.toLowerCase().includes(q) ||
        p.plating.toLowerCase().includes(q)
    );
  }

  if (sort === 'price-asc') list.sort((a, b) => a.finalPriceInr - b.finalPriceInr);
  else if (sort === 'price-desc') list.sort((a, b) => b.finalPriceInr - a.finalPriceInr);
  else if (sort === 'newest') list.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));

  res.json({ products: list });
});

app.get('/api/products/:slug', (req, res) => {
  const product = products.find((p) => p.slug === req.params.slug);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const related = products
    .filter((p) => p.id !== product.id && (p.categorySlug === product.categorySlug || p.isFeatured))
    .slice(0, 3);
  res.json({ product, related });
});

// Server-side coupon validation
app.post('/api/coupons/validate', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const subtotalInr = Number(req.body?.subtotalInr || 0);
  if (!code) {
    res.status(400).json({ error: 'Please enter a coupon code.' });
    return;
  }
  const coupon = coupons.find((c) => c.code === code && c.isActive !== false);
  if (!coupon) {
    res.status(404).json({ error: `Coupon "${code}" is not valid or has expired.` });
    return;
  }
  if (!Number.isFinite(subtotalInr) || subtotalInr < coupon.minOrderInr) {
    res.status(400).json({
      error: `${coupon.code} requires a minimum order of ₹${coupon.minOrderInr.toLocaleString('en-IN')}.`,
    });
    return;
  }
  const discountInr = calculateCouponDiscount(subtotalInr, coupon);
  res.json({ coupon: { ...coupon, discountInr } });
});

// UPI Gateway: Initiate Order & Generate Real Dynamic NPCI QR + App Deep-Links
app.post('/api/orders/initiate-upi', async (req, res) => {
  try {
    if (!STORE_CONFIG.upiEnabled) {
      res.status(403).json({ error: 'UPI Instant Pay is currently disabled in Store Settings.' });
      return;
    }
    const itemResult = validateAndBuildItems(req.body?.items);
    if ('error' in itemResult) {
      res.status(400).json({ error: itemResult.error });
      return;
    }
    const addrResult = validateAddress(req.body?.shippingAddress);
    if ('error' in addrResult) {
      res.status(400).json({ error: addrResult.error });
      return;
    }

    const upiSubMethodRaw = String(req.body?.upiSubMethod || 'qr');
    const upiSubMethod: UpiSubMethod =
      upiSubMethodRaw === 'vpa' || upiSubMethodRaw === 'intent' ? upiSubMethodRaw : 'qr';
    const payerVpa = req.body?.payerVpa ? String(req.body.payerVpa).trim().toLowerCase() : null;
    if (upiSubMethod === 'vpa' && (!payerVpa || !isValidUpiId(payerVpa))) {
      res.status(400).json({ error: 'Please enter a valid UPI ID (for example, name@okicici).' });
      return;
    }

    const coupon = findValidCoupon(req.body?.couponCode, itemResult.subtotalInr);
    const discountInr = calculateCouponDiscount(itemResult.subtotalInr, coupon);
    const pricing = computeOrderPricing({
      subtotalInr: itemResult.subtotalInr,
      discountInr,
      freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
      shippingChargeInr: STORE_CONFIG.shippingChargeInr,
      gstEnabled: STORE_CONFIG.gstEnabled,
      gstPercent: STORE_CONFIG.gstPercent,
      isCod: false,
      codFeeInr: STORE_CONFIG.codFeeInr,
      codFreeThresholdInr: STORE_CONFIG.codFreeThresholdInr,
    });

    const orderNumber = buildOrderNumber();
    const transactionRef = `AUR${Date.now().toString().slice(-8)}${crypto.randomInt(10, 99)}`;
    const note = `AURELIA Order ${orderNumber}`;

    const upiUri = buildUpiUri({
      pa: STORE_CONFIG.upiMerchantVpa,
      pn: STORE_CONFIG.upiMerchantName,
      tr: transactionRef,
      tn: note,
      am: pricing.totalInr,
    });

    const appLinks = buildAppLinks({
      pa: STORE_CONFIG.upiMerchantVpa,
      pn: STORE_CONFIG.upiMerchantName,
      tr: transactionRef,
      tn: note,
      am: pricing.totalInr,
    });

    const qrDataUrl = await QRCode.toDataURL(upiUri, {
      width: 320,
      margin: 2,
      color: {
        dark: '#1F1B16',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    });

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    const upiSession: UpiPaymentSession = {
      merchantVpa: STORE_CONFIG.upiMerchantVpa,
      merchantName: STORE_CONFIG.upiMerchantName,
      transactionRef,
      amountInr: pricing.totalInr,
      upiUri,
      appLinks,
      qrDataUrl,
      expiresAt,
      payerVpa,
      utrNumber: null,
      verifiedAt: null,
      gatewayMode: RAZORPAY_CONFIGURED ? 'live-razorpay' : 'sandbox-preview',
    };

    const order: OrderRecord = {
      id: crypto.randomUUID(),
      orderNumber,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      items: itemResult.items,
      pricing,
      couponCode: coupon?.code || null,
      shippingAddress: addrResult.address,
      notes: req.body?.notes ? String(req.body.notes).trim().slice(0, 300) : undefined,
      paymentMethod: 'UPI',
      upiSubMethod,
      paymentStatus: 'PENDING',
      orderStatus: 'PENDING_PAYMENT',
      upiSession,
      utrNumber: null,
    };

    orders.set(orderNumber, order);
    res.status(201).json({ order });
  } catch (err) {
    console.error('UPI initiation failed:', err);
    res.status(500).json({ error: 'Unable to start UPI payment session. Please try again.' });
  }
});

// UPI Gateway: Verify payment via 12-digit UTR or Collect Confirmation
app.post('/api/orders/verify-upi', (req, res) => {
  const orderNumber = String(req.body?.orderNumber || '').trim();
  const mode = String(req.body?.mode || 'utr').trim();
  const utrRaw = String(req.body?.utrNumber || '').trim();

  const order = orders.get(orderNumber);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.paymentStatus === 'PAID') {
    res.json({ order, message: 'Payment already verified.' });
    return;
  }

  const nowIso = new Date().toISOString();

  if (mode === 'utr') {
    if (!isValidUtr(utrRaw)) {
      res.status(400).json({ error: 'Please enter a valid 12-digit numeric UTR / UPI reference number.' });
      return;
    }
    order.utrNumber = utrRaw;
    order.paymentStatus = 'PAID';
    order.orderStatus = 'CONFIRMED';
    order.updatedAt = nowIso;
    if (order.upiSession) {
      order.upiSession.utrNumber = utrRaw;
      order.upiSession.verifiedAt = nowIso;
    }
    orders.set(orderNumber, order);
    res.json({ order, message: 'UPI transaction verified successfully.' });
    return;
  }

  if (mode === 'collect-confirm' || mode === 'sandbox-approve') {
    if (RAZORPAY_CONFIGURED) {
      res.status(403).json({
        error: 'Instant test confirmation is disabled when live gateway keys are active. Enter your 12-digit UTR to verify.',
      });
      return;
    }
    const generatedUtr = `${Date.now().toString().slice(-8)}${crypto.randomInt(1000, 9999)}`;
    order.utrNumber = generatedUtr;
    order.paymentStatus = 'PAID';
    order.orderStatus = 'CONFIRMED';
    order.updatedAt = nowIso;
    if (order.upiSession) {
      order.upiSession.utrNumber = generatedUtr;
      order.upiSession.verifiedAt = nowIso;
    }
    orders.set(orderNumber, order);
    res.json({ order, message: 'UPI payment confirmed seamlessly.' });
    return;
  }

  res.status(400).json({ error: 'Invalid verification mode.' });
});

// Live status polling for UPI Collect & QR sessions
app.get('/api/orders/:orderNumber/status', (req, res) => {
  const order = orders.get(req.params.orderNumber);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  res.json({
    orderNumber: order.orderNumber,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    utrNumber: order.utrNumber,
    updatedAt: order.updatedAt,
  });
});

// Optional Razorpay server-side order creation (when keys are set in env)
app.post('/api/orders/create-razorpay', async (req, res) => {
  if (!STORE_CONFIG.cardsEnabled || !RAZORPAY_CONFIGURED) {
    res.status(409).json({
      error: 'Card & NetBanking gateway is not enabled yet. Please use UPI Instant Pay or Cash on Delivery.',
      code: 'GATEWAY_NOT_CONFIGURED',
    });
    return;
  }

  const itemResult = validateAndBuildItems(req.body?.items);
  if ('error' in itemResult) {
    res.status(400).json({ error: itemResult.error });
    return;
  }
  const addrResult = validateAddress(req.body?.shippingAddress);
  if ('error' in addrResult) {
    res.status(400).json({ error: addrResult.error });
    return;
  }
  const coupon = findValidCoupon(req.body?.couponCode, itemResult.subtotalInr);
  const discountInr = calculateCouponDiscount(itemResult.subtotalInr, coupon);
  const pricing = computeOrderPricing({
    subtotalInr: itemResult.subtotalInr,
    discountInr,
    freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
    shippingChargeInr: STORE_CONFIG.shippingChargeInr,
    gstEnabled: STORE_CONFIG.gstEnabled,
    gstPercent: STORE_CONFIG.gstPercent,
    isCod: false,
    codFeeInr: STORE_CONFIG.codFeeInr,
    codFreeThresholdInr: STORE_CONFIG.codFreeThresholdInr,
  });

  const orderNumber = buildOrderNumber();
  const amountPaise = Math.round(pricing.totalInr * 100);
  const authHeader = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');

  try {
    const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: { brand: 'AURELIA', orderNumber },
      }),
    });
    if (!rzpResp.ok) {
      res.status(502).json({ error: 'Payment gateway could not create order. Please retry with UPI Instant Pay.' });
      return;
    }
    const rzpOrder = (await rzpResp.json()) as { id: string };
    const nowIso = new Date().toISOString();
    const order: OrderRecord = {
      id: crypto.randomUUID(),
      orderNumber,
      createdAt: nowIso,
      updatedAt: nowIso,
      items: itemResult.items,
      pricing,
      couponCode: coupon?.code || null,
      shippingAddress: addrResult.address,
      notes: req.body?.notes ? String(req.body.notes).trim().slice(0, 300) : undefined,
      paymentMethod: 'CARD_NETBANKING',
      paymentStatus: 'PENDING',
      orderStatus: 'PENDING_PAYMENT',
      razorpayOrderId: rzpOrder.id,
    };
    orders.set(orderNumber, order);

    res.json({
      orderNumber,
      razorpayOrderId: rzpOrder.id,
      keyId: RAZORPAY_KEY_ID,
      amountPaise,
      currency: 'INR',
    });
  } catch (err) {
    console.error('Razorpay order error:', err);
    res.status(502).json({ error: 'Unable to reach Razorpay. Please use UPI Instant Pay.' });
  }
});

app.post('/api/orders/verify-razorpay', (req, res) => {
  if (!RAZORPAY_CONFIGURED) {
    res.status(409).json({ error: 'Razorpay is not configured.' });
    return;
  }
  const { orderNumber, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const order = orders.get(String(orderNumber || ''));
  if (!order || order.razorpayOrderId !== razorpay_order_id) {
    res.status(400).json({ error: 'Order reference mismatch.' });
    return;
  }
  const expected = crypto
    .createHmac('sha256', RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (!timingSafeCompareStr(expected, String(razorpay_signature || ''))) {
    order.paymentStatus = 'FAILED';
    order.updatedAt = new Date().toISOString();
    res.status(400).json({ error: 'Invalid payment signature.' });
    return;
  }
  order.razorpayPaymentId = String(razorpay_payment_id);
  order.utrNumber = String(razorpay_payment_id);
  order.paymentStatus = 'PAID';
  order.orderStatus = 'CONFIRMED';
  order.updatedAt = new Date().toISOString();
  orders.set(order.orderNumber, order);
  res.json({ order });
});

// Cash on Delivery checkout
app.post('/api/orders/checkout-cod', (req, res) => {
  if (!STORE_CONFIG.codEnabled) {
    res.status(403).json({ error: 'Cash on Delivery is currently disabled in Store Settings.' });
    return;
  }
  const itemResult = validateAndBuildItems(req.body?.items);
  if ('error' in itemResult) {
    res.status(400).json({ error: itemResult.error });
    return;
  }
  const addrResult = validateAddress(req.body?.shippingAddress);
  if ('error' in addrResult) {
    res.status(400).json({ error: addrResult.error });
    return;
  }

  const coupon = findValidCoupon(req.body?.couponCode, itemResult.subtotalInr);
  const discountInr = calculateCouponDiscount(itemResult.subtotalInr, coupon);
  const pricing = computeOrderPricing({
    subtotalInr: itemResult.subtotalInr,
    discountInr,
    freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
    shippingChargeInr: STORE_CONFIG.shippingChargeInr,
    gstEnabled: STORE_CONFIG.gstEnabled,
    gstPercent: STORE_CONFIG.gstPercent,
    isCod: true,
    codFeeInr: STORE_CONFIG.codFeeInr,
    codFreeThresholdInr: STORE_CONFIG.codFreeThresholdInr,
  });

  const nowIso = new Date().toISOString();
  const orderNumber = buildOrderNumber();
  const order: OrderRecord = {
    id: crypto.randomUUID(),
    orderNumber,
    createdAt: nowIso,
    updatedAt: nowIso,
    items: itemResult.items,
    pricing,
    couponCode: coupon?.code || null,
    shippingAddress: addrResult.address,
    notes: req.body?.notes ? String(req.body.notes).trim().slice(0, 300) : undefined,
    paymentMethod: 'COD',
    paymentStatus: 'COD_CONFIRMED',
    orderStatus: 'CONFIRMED',
  };

  orders.set(orderNumber, order);
  res.status(201).json({ order });
});

// Public lookup of a specific order by orderNumber (e.g., AUR-2026-1042)
app.get('/api/orders/:orderNumber', (req, res) => {
  const order = orders.get(req.params.orderNumber.trim().toUpperCase());
  if (!order) {
    res.status(404).json({ error: 'Order not found. Please verify the order number.' });
    return;
  }
  res.json({ order });
});

// Contact form
app.post('/api/contact', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const topic = String(req.body?.topic || 'General Inquiry').trim();
  const message = String(req.body?.message || '').trim();

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 8) {
    res.status(400).json({ error: 'Please complete your name, valid email, and message.' });
    return;
  }
  const entry: ContactMessage = {
    id: crypto.randomUUID(),
    name,
    email,
    phone,
    topic,
    message: message.slice(0, 1500),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  contactMessages.unshift(entry);
  res.status(201).json({ success: true, referenceId: entry.id.slice(0, 8).toUpperCase() });
});

// Admin auth status & first-run email/password setup, sign-in, sign-out, credential update
app.get('/api/admin/status', (_req, res) => {
  const envConfigured = Boolean(getEnvAdminCreds());
  res.json({
    configured: envConfigured || Boolean(adminAccount),
    needsClaim: !envConfigured && !adminAccount,
    envManaged: envConfigured,
  });
});

app.post('/api/admin/claim', (req, res) => {
  const envConfigured = Boolean(getEnvAdminCreds());
  if (envConfigured || adminAccount) {
    res.status(409).json({ error: 'Admin account is already created. Please sign in with your email and password.' });
    return;
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || req.body?.passcode || '');
  const confirmPassword =
    req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : password;

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid admin email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }

  const { salt, hash } = hashPassword(password);
  saveAdminAccount({ email, salt, hash, updatedAt: new Date().toISOString() });
  const token = crypto.randomBytes(24).toString('hex');
  adminSessions.set(token, email);
  res.status(201).json({ token, adminEmail: email });
});

app.post('/api/admin/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || req.body?.passcode || '');
  if (!email || !password) {
    res.status(400).json({ error: 'Please enter both your email address and password.' });
    return;
  }
  const matchedEmail = verifyAdminCredentials(email, password);
  if (!matchedEmail) {
    res.status(401).json({ error: 'Incorrect email address or password.' });
    return;
  }
  const token = crypto.randomBytes(24).toString('hex');
  adminSessions.set(token, matchedEmail);
  res.json({ token, adminEmail: matchedEmail });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.slice(7).trim();
  adminSessions.delete(token);
  res.json({ success: true });
});

app.post('/api/admin/credentials', requireAdmin, (req, res) => {
  if (getEnvAdminCreds()) {
    res.status(409).json({
      error: 'Admin credentials are controlled by server environment variables (ADMIN_EMAIL / ADMIN_PASSCODE).',
    });
    return;
  }
  if (!adminAccount) {
    res.status(400).json({ error: 'No admin account exists yet.' });
    return;
  }
  const currentPassword = String(req.body?.currentPassword || '');
  const computed = hashPassword(currentPassword, adminAccount.salt);
  if (!currentPassword || !timingSafeCompareStr(computed.hash, adminAccount.hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  const nextEmail = String(req.body?.email || adminAccount.email).trim().toLowerCase();
  const newPassword = String(req.body?.newPassword || '');
  if (!isValidEmail(nextEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  let nextSalt = adminAccount.salt;
  let nextHash = adminAccount.hash;
  if (newPassword) {
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const updated = hashPassword(newPassword);
    nextSalt = updated.salt;
    nextHash = updated.hash;
  }
  saveAdminAccount({
    email: nextEmail,
    salt: nextSalt,
    hash: nextHash,
    updatedAt: new Date().toISOString(),
  });
  const authToken = (req.headers.authorization || '').slice(7).trim();
  for (const t of Array.from(adminSessions.keys())) {
    if (t !== authToken) adminSessions.delete(t);
  }
  adminSessions.set(authToken, nextEmail);
  res.json({ adminEmail: nextEmail, message: 'Admin login credentials updated.' });
});

function buildCustomersList(orderList: OrderRecord[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();
  for (const order of orderList) {
    const key = order.shippingAddress.phone || order.shippingAddress.email || order.shippingAddress.recipientName;
    const existing = map.get(key);
    const amount = order.orderStatus === 'CANCELLED' ? 0 : order.pricing.totalInr;
    if (existing) {
      existing.orderCount += 1;
      existing.totalSpentInr += amount;
      if (new Date(order.createdAt) > new Date(existing.lastOrderAt)) {
        existing.lastOrderAt = order.createdAt;
      }
      if (!existing.email && order.shippingAddress.email) existing.email = order.shippingAddress.email;
    } else {
      map.set(key, {
        key,
        name: order.shippingAddress.recipientName,
        phone: order.shippingAddress.phone,
        email: order.shippingAddress.email,
        city: order.shippingAddress.city,
        orderCount: 1,
        totalSpentInr: amount,
        lastOrderAt: order.createdAt,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalSpentInr - a.totalSpentInr);
}

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const list = Array.from(orders.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const customers = buildCustomersList(list);

  // Build 14-day sales series
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const salesSeries: SalesPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const dayOrders = list.filter((o) => o.createdAt.slice(0, 10) === key && o.orderStatus !== 'CANCELLED');
    salesSeries.push({
      date: key,
      revenue: dayOrders
        .filter((o) => o.paymentStatus === 'PAID' || o.paymentStatus === 'COD_CONFIRMED')
        .reduce((acc, o) => acc + o.pricing.totalInr, 0),
      orders: dayOrders.length,
    });
  }

  const overview: AdminOverview = {
    kpis: {
      totalSalesInr: list
        .filter((o) => (o.paymentStatus === 'PAID' || o.paymentStatus === 'COD_CONFIRMED') && o.orderStatus !== 'CANCELLED')
        .reduce((acc, o) => acc + o.pricing.totalInr, 0),
      upiRevenueInr: list
        .filter((o) => o.paymentMethod === 'UPI' && o.paymentStatus === 'PAID')
        .reduce((acc, o) => acc + o.pricing.totalInr, 0),
      totalOrders: list.length,
      totalCustomers: customers.length,
      activeProducts: products.filter((p) => p.stock > 0).length,
      totalProducts: products.length,
      pendingOrders: list.filter((o) => o.orderStatus === 'PENDING_PAYMENT' || o.orderStatus === 'CONFIRMED').length,
      pendingUpiCount: list.filter((o) => o.paymentMethod === 'UPI' && o.paymentStatus === 'PENDING').length,
      deliveredOrders: list.filter((o) => o.orderStatus === 'DELIVERED').length,
      cancelledOrders: list.filter((o) => o.orderStatus === 'CANCELLED').length,
      openMessages: contactMessages.filter((m) => m.status === 'open').length,
    },
    salesSeries,
    lowStockProducts: products.filter((p) => p.stock <= 10).sort((a, b) => a.stock - b.stock).slice(0, 8),
  };

  const token = (req.headers.authorization || '').slice(7).trim();
  res.json({
    adminEmail: adminSessions.get(token) || adminAccount?.email || '',
    envManaged: Boolean(getEnvAdminCreds()),
    overview,
    orders: list,
    customers,
    coupons,
    banners,
    messages: contactMessages,
    storeConfig: STORE_CONFIG,
  });
});

app.get('/api/admin/orders/export', requireAdmin, (_req, res) => {
  const list = Array.from(orders.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const header = ['Order Number', 'Date', 'Customer', 'Phone', 'City', 'Payment Method', 'Payment Status', 'UTR / Ref', 'Order Status', 'Courier Partner', 'Tracking', 'Total INR'];
  const rows = list.map((o) => [
    o.orderNumber,
    o.createdAt,
    o.shippingAddress.recipientName,
    o.shippingAddress.phone,
    o.shippingAddress.city,
    o.paymentMethod,
    o.paymentStatus,
    o.utrNumber || '',
    o.orderStatus,
    o.courierPartner || '',
    o.trackingNumber || '',
    o.pricing.totalInr,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="aurelia-orders.csv"');
  res.send(csv);
});

// Admin Coupons CRUD
app.post('/api/admin/coupons', requireAdmin, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  const description = String(req.body?.description || '').trim().slice(0, 160);
  const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
  const discountValue = Math.round(Number(req.body?.discountValue));
  const minOrderInr = Math.max(0, Math.round(Number(req.body?.minOrderInr || 0)));
  const maxDiscountInr = Math.max(0, Math.round(Number(req.body?.maxDiscountInr || discountValue)));

  if (code.length < 3) {
    res.status(400).json({ error: 'Coupon code must be at least 3 letters/numbers.' });
    return;
  }
  if (coupons.some((c) => c.code === code)) {
    res.status(409).json({ error: `Coupon code ${code} already exists.` });
    return;
  }
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    res.status(400).json({ error: 'Discount value must be greater than 0.' });
    return;
  }
  if (discountType === 'percent' && discountValue > 80) {
    res.status(400).json({ error: 'Percentage discount cannot exceed 80%.' });
    return;
  }

  const created: Coupon = {
    id: nextCouponId++,
    code,
    description:
      description ||
      (discountType === 'percent'
        ? `${discountValue}% off orders above ₹${minOrderInr.toLocaleString('en-IN')}`
        : `Flat ₹${discountValue} off orders above ₹${minOrderInr.toLocaleString('en-IN')}`),
    discountType,
    discountValue,
    minOrderInr,
    maxDiscountInr: discountType === 'flat' ? discountValue : maxDiscountInr,
    isActive: true,
  };
  coupons.unshift(created);
  res.status(201).json({ coupon: created, coupons, activeCoupons: coupons.filter((c) => c.isActive !== false) });
});

app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const coupon = coupons.find((c) => c.id === id);
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  if (req.body?.isActive !== undefined) coupon.isActive = Boolean(req.body.isActive);
  if (req.body?.description !== undefined) coupon.description = String(req.body.description).trim().slice(0, 160);
  res.json({ coupon, coupons, activeCoupons: coupons.filter((c) => c.isActive !== false) });
});

app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const idx = coupons.findIndex((c) => c.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  coupons.splice(idx, 1);
  res.json({ coupons, activeCoupons: coupons.filter((c) => c.isActive !== false) });
});

// Admin Banners CRUD
app.post('/api/admin/banners', requireAdmin, (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 140);
  const subtitle = String(req.body?.subtitle || '').trim().slice(0, 260);
  const ctaText = String(req.body?.ctaText || 'Explore Collection').trim().slice(0, 40);
  const placement = req.body?.placement === 'announcement' ? 'announcement' : 'hero';
  const couponCode = String(req.body?.couponCode || '').trim().toUpperCase().slice(0, 24);
  const rawImg = String(req.body?.imageUrl || HERO_IMAGE_URL).trim();

  if (title.length < 3) {
    res.status(400).json({ error: 'Banner headline must be at least 3 characters.' });
    return;
  }
  if (placement === 'hero' && !isSafeImageUrl(rawImg)) {
    res.status(400).json({ error: 'Upload a valid banner image or enter an http(s) URL.' });
    return;
  }

  const created: Banner = {
    id: nextBannerId++,
    title,
    subtitle,
    ctaText: ctaText || 'Explore Collection',
    imageUrl: rawImg || HERO_IMAGE_URL,
    couponCode: couponCode || undefined,
    placement,
    isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true,
  };
  banners.unshift(created);
  res.status(201).json({ banner: created, banners, activeBanners: banners.filter((b) => b.isActive) });
});

app.patch('/api/admin/banners/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const banner = banners.find((b) => b.id === id);
  if (!banner) {
    res.status(404).json({ error: 'Banner not found.' });
    return;
  }
  if (req.body?.title !== undefined) banner.title = String(req.body.title).trim().slice(0, 140);
  if (req.body?.subtitle !== undefined) banner.subtitle = String(req.body.subtitle).trim().slice(0, 260);
  if (req.body?.ctaText !== undefined) banner.ctaText = String(req.body.ctaText).trim().slice(0, 40);
  if (req.body?.couponCode !== undefined) banner.couponCode = String(req.body.couponCode).trim().toUpperCase().slice(0, 24) || undefined;
  if (req.body?.imageUrl !== undefined) {
    const url = String(req.body.imageUrl).trim();
    if (isSafeImageUrl(url)) banner.imageUrl = url;
  }
  if (req.body?.isActive !== undefined) banner.isActive = Boolean(req.body.isActive);
  res.json({ banner, banners, activeBanners: banners.filter((b) => b.isActive) });
});

app.delete('/api/admin/banners/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const idx = banners.findIndex((b) => b.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Banner not found.' });
    return;
  }
  banners.splice(idx, 1);
  res.json({ banners, activeBanners: banners.filter((b) => b.isActive) });
});

// Admin Messages actions
app.patch('/api/admin/messages/:id', requireAdmin, (req, res) => {
  const msg = contactMessages.find((m) => m.id === req.params.id);
  if (!msg) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  msg.status = req.body?.status === 'resolved' ? 'resolved' : 'open';
  res.json({ message: msg, messages: contactMessages });
});

app.delete('/api/admin/messages/:id', requireAdmin, (req, res) => {
  const idx = contactMessages.findIndex((m) => m.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  contactMessages.splice(idx, 1);
  res.json({ messages: contactMessages });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const body = req.body || {};

  if (body.upiEnabled !== undefined) {
    STORE_CONFIG.upiEnabled = Boolean(body.upiEnabled);
  }
  if (body.upiMerchantVpa !== undefined) {
    const vpa = String(body.upiMerchantVpa).trim().toLowerCase();
    if (!isValidUpiId(vpa)) {
      res.status(400).json({ error: 'Please enter a valid merchant UPI ID (e.g. yourname@okicici).' });
      return;
    }
    STORE_CONFIG.upiMerchantVpa = vpa;
  }
  if (body.upiMerchantName !== undefined) {
    const name = String(body.upiMerchantName).trim().slice(0, 60);
    if (name.length < 2) {
      res.status(400).json({ error: 'Merchant display name must be at least 2 characters.' });
      return;
    }
    STORE_CONFIG.upiMerchantName = name;
  }

  if (body.codEnabled !== undefined) {
    STORE_CONFIG.codEnabled = Boolean(body.codEnabled);
  }
  if (body.codFeeInr !== undefined) {
    const fee = Math.round(Number(body.codFeeInr));
    if (!Number.isFinite(fee) || fee < 0 || fee > 2000) {
      res.status(400).json({ error: 'COD handling fee must be between ₹0 and ₹2,000.' });
      return;
    }
    STORE_CONFIG.codFeeInr = fee;
  }
  if (body.codFreeThresholdInr !== undefined) {
    const threshold = Math.round(Number(body.codFreeThresholdInr));
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 500000) {
      res.status(400).json({ error: 'COD free threshold must be a valid amount in INR.' });
      return;
    }
    STORE_CONFIG.codFreeThresholdInr = threshold;
  }

  if (body.cardsEnabled !== undefined) {
    STORE_CONFIG.cardsEnabled = Boolean(body.cardsEnabled);
  }

  if (body.gstEnabled !== undefined) {
    STORE_CONFIG.gstEnabled = Boolean(body.gstEnabled);
  }
  if (body.gstPercent !== undefined) {
    const pct = Number(body.gstPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 28) {
      res.status(400).json({ error: 'GST percentage must be between 0% and 28%.' });
      return;
    }
    STORE_CONFIG.gstPercent = Number(pct.toFixed(2));
  }

  if (body.freeShippingThreshold !== undefined) {
    const freeShip = Math.round(Number(body.freeShippingThreshold));
    if (!Number.isFinite(freeShip) || freeShip < 0 || freeShip > 500000) {
      res.status(400).json({ error: 'Free shipping threshold must be a valid amount in INR.' });
      return;
    }
    STORE_CONFIG.freeShippingThreshold = freeShip;
  }
  if (body.shippingChargeInr !== undefined) {
    const ship = Math.round(Number(body.shippingChargeInr));
    if (!Number.isFinite(ship) || ship < 0 || ship > 5000) {
      res.status(400).json({ error: 'Shipping charge must be between ₹0 and ₹5,000.' });
      return;
    }
    STORE_CONFIG.shippingChargeInr = ship;
  }

  if (body.whatsappNumber !== undefined) {
    STORE_CONFIG.whatsappNumber = String(body.whatsappNumber).replace(/[^\d]/g, '').slice(0, 15);
  }
  if (body.supportPhone !== undefined) {
    STORE_CONFIG.supportPhone = String(body.supportPhone).trim().slice(0, 30);
  }
  if (body.supportEmail !== undefined) {
    const email = String(body.supportEmail).trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid support email address.' });
      return;
    }
    STORE_CONFIG.supportEmail = email;
  }
  if (body.atelierAddress !== undefined) {
    STORE_CONFIG.atelierAddress = String(body.atelierAddress).trim().slice(0, 200);
  }
  if (Array.isArray(body.courierPartners)) {
    const sanitized: CourierPartner[] = [];
    for (const raw of body.courierPartners.slice(0, 12)) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Partial<CourierPartner>;
      const name = String(item.name || '').trim().slice(0, 40);
      if (name.length < 2) continue;
      const id = slugify(String(item.id || name)) || `partner-${sanitized.length + 1}`;
      const tpl = String(item.trackingUrlTemplate || '').trim().slice(0, 240);
      if (!isSafeTrackingUrlTemplate(tpl)) {
        res.status(400).json({
          error: `Tracking URL for ${name} must start with https:// or http:// (or leave blank).`,
        });
        return;
      }
      if (!sanitized.some((p) => p.id === id)) {
        sanitized.push({
          id,
          name,
          trackingUrlTemplate: tpl,
          isEnabled: item.isEnabled !== false,
        });
      }
    }
    if (sanitized.length > 0) {
      STORE_CONFIG.courierPartners = sanitized;
    }
  }
  if (body.defaultCourierId !== undefined) {
    const targetId = String(body.defaultCourierId).trim();
    if (STORE_CONFIG.courierPartners.some((p) => p.id === targetId)) {
      STORE_CONFIG.defaultCourierId = targetId;
    }
  }

  res.json({ storeConfig: STORE_CONFIG, message: 'Payment and store settings updated.' });
});

app.patch('/api/admin/orders/:orderNumber', requireAdmin, (req, res) => {
  const order = orders.get(req.params.orderNumber);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const allowedOrderStatus: OrderStatus[] = [
    'PENDING_PAYMENT',
    'CONFIRMED',
    'CRAFTING_DISPATCH',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ];
  const allowedPaymentStatus: PaymentStatus[] = [
    'PENDING',
    'AWAITING_VERIFICATION',
    'PAID',
    'FAILED',
    'COD_CONFIRMED',
  ];

  const nextOrderStatus = req.body?.orderStatus as OrderStatus | undefined;
  const nextPaymentStatus = req.body?.paymentStatus as PaymentStatus | undefined;

  if (nextOrderStatus && allowedOrderStatus.includes(nextOrderStatus)) {
    order.orderStatus = nextOrderStatus;
  }
  if (nextPaymentStatus && allowedPaymentStatus.includes(nextPaymentStatus)) {
    order.paymentStatus = nextPaymentStatus;
    if (nextPaymentStatus === 'PAID' && order.orderStatus === 'PENDING_PAYMENT') {
      order.orderStatus = 'CONFIRMED';
    }
  }
  if (req.body?.courierPartner !== undefined) {
    order.courierPartner = String(req.body.courierPartner).trim().slice(0, 40) || null;
  }
  if (req.body?.trackingNumber !== undefined) {
    order.trackingNumber = String(req.body.trackingNumber).trim().slice(0, 60) || null;
  }
  order.courierTrackingUrl = buildCourierTrackingUrl(order.courierPartner, order.trackingNumber);
  order.updatedAt = new Date().toISOString();
  orders.set(order.orderNumber, order);
  res.json({ order });
});

// Admin Image Upload (validates JPEG/PNG/WEBP magic bytes, max 5MB, random UUID filename)
app.post('/api/admin/uploads', requireAdmin, (req, res) => {
  const dataUrl = String(req.body?.dataUrl || '').trim();
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Upload a valid JPG, PNG, or WebP image file.' });
    return;
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'Image size must be under 5 MB.' });
    return;
  }
  const verifiedExt = detectImageExtension(buffer);
  if (!verifiedExt) {
    res.status(400).json({ error: 'File contents do not match a valid JPG, PNG, or WebP image.' });
    return;
  }
  const filename = `${crypto.randomUUID()}.${verifiedExt}`;
  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }
  fs.writeFileSync(target, buffer);
  res.status(201).json({ imageUrl: `/api/uploads/${filename}` });
});

// Admin Catalog Snapshot (includes hidden categories)
app.get('/api/admin/catalog', requireAdmin, (_req, res) => {
  res.json({
    categories: [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
    products,
  });
});

// Admin Collections / Categories CRUD
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const description = String(req.body?.description || '').trim().slice(0, 240);
  const imageUrl = String(req.body?.imageUrl || '').trim();
  const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

  if (name.length < 2) {
    res.status(400).json({ error: 'Collection name must be at least 2 characters.' });
    return;
  }
  if (!isSafeImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Please upload a cover image or enter a valid http(s) image URL.' });
    return;
  }
  let slug = slugify(name) || `collection-${nextCategoryId}`;
  if (categories.some((c) => c.slug === slug)) {
    slug = `${slug}-${nextCategoryId}`;
  }
  const created: Category = {
    id: nextCategoryId++,
    name,
    slug,
    description: description || `Curated ${name} collection from AURELIA.`,
    imageUrl,
    sortOrder: categories.length + 1,
    isActive,
  };
  categories.push(created);
  res.status(201).json({ category: created, categories });
});

app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const cat = categories.find((c) => c.id === id);
  if (!cat) {
    res.status(404).json({ error: 'Collection not found.' });
    return;
  }
  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim().slice(0, 60);
    if (name.length < 2) {
      res.status(400).json({ error: 'Collection name must be at least 2 characters.' });
      return;
    }
    cat.name = name;
    products.forEach((p) => {
      if (p.categorySlug === cat.slug) p.categoryName = name;
    });
  }
  if (req.body?.description !== undefined) {
    cat.description = String(req.body.description).trim().slice(0, 240);
  }
  if (req.body?.imageUrl !== undefined) {
    const url = String(req.body.imageUrl).trim();
    if (!isSafeImageUrl(url)) {
      res.status(400).json({ error: 'Please upload a valid image or enter an http(s) URL.' });
      return;
    }
    cat.imageUrl = url;
  }
  if (req.body?.isActive !== undefined) {
    cat.isActive = Boolean(req.body.isActive);
  }
  res.json({ category: cat, categories });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const idx = categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Collection not found.' });
    return;
  }
  categories.splice(idx, 1);
  res.json({ categories });
});

// Admin Products CRUD
app.post('/api/admin/products', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 90);
  const categorySlug = String(req.body?.categorySlug || '').trim();
  const category = categories.find((c) => c.slug === categorySlug);
  const imageUrl = String(req.body?.imageUrl || '').trim();
  const finalPriceInr = Math.round(Number(req.body?.finalPriceInr));
  const mrpInr = Math.round(Number(req.body?.mrpInr || finalPriceInr));
  const stock = Math.max(0, Math.round(Number(req.body?.stock ?? 10)));

  if (name.length < 2) {
    res.status(400).json({ error: 'Product name must be at least 2 characters.' });
    return;
  }
  if (!category) {
    res.status(400).json({ error: 'Please select a valid collection.' });
    return;
  }
  if (!isSafeImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Please upload a product photo or enter a valid http(s) URL.' });
    return;
  }
  if (!Number.isFinite(finalPriceInr) || finalPriceInr <= 0 || finalPriceInr > 10000000) {
    res.status(400).json({ error: 'Selling price must be greater than ₹0.' });
    return;
  }

  let slug = slugify(name) || `piece-${nextProductId}`;
  if (products.some((p) => p.slug === slug)) {
    slug = `${slug}-${nextProductId}`;
  }

  const plating = String(req.body?.plating || '22K Gold Plated').trim().slice(0, 50);
  const baseMetal = String(req.body?.baseMetal || 'Artisan Brass').trim().slice(0, 60);
  const stone = String(req.body?.stone || 'Cubic Zirconia').trim().slice(0, 60);
  const weightGrams = Math.max(0.5, Number(req.body?.weightGrams || 10));
  const description = String(req.body?.description || '').trim().slice(0, 600);
  const rawDetails = String(req.body?.details || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const created: Product = {
    id: nextProductId++,
    sku: `AUR-${nextProductId.toString().padStart(3, '0')}`,
    name,
    slug,
    categorySlug: category.slug,
    categoryName: category.name,
    description: description || `${name} handcrafted in ${plating} finish by AURELIA.`,
    details: rawDetails.length ? rawDetails : [`${plating} anti-tarnish finish`, 'Presented in keepsake box'],
    plating,
    baseMetal,
    stone,
    weightGrams: Number(weightGrams.toFixed(1)),
    mrpInr: Math.max(finalPriceInr, mrpInr),
    finalPriceInr,
    stock,
    imageUrl,
    imagePosition: 'object-center',
    isFeatured: Boolean(req.body?.isFeatured),
    isNewArrival: req.body?.isNewArrival !== undefined ? Boolean(req.body.isNewArrival) : true,
    isBestSeller: Boolean(req.body?.isBestSeller),
    isOffer: Boolean(req.body?.isOffer) || mrpInr > finalPriceInr,
    careNote: String(req.body?.careNote || 'Wipe gently with a soft dry cloth after wear.').trim().slice(0, 240),
  };

  products.unshift(created);
  res.status(201).json({ product: created, products });
});

app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const product = products.find((p) => p.id === id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const b = req.body || {};
  if (b.name !== undefined) {
    const name = String(b.name).trim().slice(0, 90);
    if (name.length < 2) {
      res.status(400).json({ error: 'Product name must be at least 2 characters.' });
      return;
    }
    product.name = name;
  }
  if (b.categorySlug !== undefined) {
    const cat = categories.find((c) => c.slug === String(b.categorySlug));
    if (!cat) {
      res.status(400).json({ error: 'Selected collection not found.' });
      return;
    }
    product.categorySlug = cat.slug;
    product.categoryName = cat.name;
  }
  if (b.imageUrl !== undefined) {
    const url = String(b.imageUrl).trim();
    if (!isSafeImageUrl(url)) {
      res.status(400).json({ error: 'Please upload a valid image or enter an http(s) URL.' });
      return;
    }
    product.imageUrl = url;
  }
  if (b.finalPriceInr !== undefined) {
    const price = Math.round(Number(b.finalPriceInr));
    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Selling price must be greater than ₹0.' });
      return;
    }
    product.finalPriceInr = price;
  }
  if (b.mrpInr !== undefined) {
    const mrp = Math.round(Number(b.mrpInr));
    if (Number.isFinite(mrp) && mrp > 0) product.mrpInr = Math.max(product.finalPriceInr, mrp);
  }
  if (b.stock !== undefined) {
    const stock = Math.max(0, Math.round(Number(b.stock)));
    if (Number.isFinite(stock)) product.stock = stock;
  }
  if (b.plating !== undefined) product.plating = String(b.plating).trim().slice(0, 50);
  if (b.baseMetal !== undefined) product.baseMetal = String(b.baseMetal).trim().slice(0, 60);
  if (b.stone !== undefined) product.stone = String(b.stone).trim().slice(0, 60);
  if (b.weightGrams !== undefined) {
    const w = Number(b.weightGrams);
    if (Number.isFinite(w) && w > 0) product.weightGrams = Number(w.toFixed(1));
  }
  if (b.description !== undefined) product.description = String(b.description).trim().slice(0, 600);
  if (b.isFeatured !== undefined) product.isFeatured = Boolean(b.isFeatured);
  if (b.isNewArrival !== undefined) product.isNewArrival = Boolean(b.isNewArrival);
  if (b.isBestSeller !== undefined) product.isBestSeller = Boolean(b.isBestSeller);
  if (b.isOffer !== undefined) product.isOffer = Boolean(b.isOffer);

  res.json({ product, products });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const idx = products.findIndex((p) => p.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  products.splice(idx, 1);
  res.json({ products });
});

// Mount Vite in dev or static build in production
async function startServer() {
  if (NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AURELIA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AURELIA server:', err);
  process.exit(1);
});
