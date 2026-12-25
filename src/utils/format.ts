import type { Coupon, OrderPricing } from '../types.ts';

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatInrExact(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function calculateCouponDiscount(subtotalInr: number, coupon: Coupon | null): number {
  if (!coupon || subtotalInr < coupon.minOrderInr) return 0;
  if (coupon.discountType === 'flat') {
    return Math.min(coupon.discountValue, subtotalInr);
  }
  const raw = Math.round((subtotalInr * coupon.discountValue) / 100);
  return Math.min(raw, coupon.maxDiscountInr, subtotalInr);
}

export function computeOrderPricing(params: {
  subtotalInr: number;
  discountInr: number;
  freeShippingThreshold: number;
  shippingChargeInr: number;
  gstEnabled?: boolean;
  gstPercent: number;
  isCod?: boolean;
  codFeeInr?: number;
  codFreeThresholdInr?: number;
}): OrderPricing {
  const subtotalInr = Math.max(0, Math.round(params.subtotalInr));
  const discountInr = Math.min(subtotalInr, Math.max(0, Math.round(params.discountInr)));
  const taxableAmountInr = Math.max(0, subtotalInr - discountInr);
  const effectiveGstPercent = params.gstEnabled ? Math.max(0, params.gstPercent) : 0;
  const gstInr = effectiveGstPercent > 0 ? Math.round((taxableAmountInr * effectiveGstPercent) / 100) : 0;
  const shippingInr =
    taxableAmountInr === 0 || taxableAmountInr >= params.freeShippingThreshold
      ? 0
      : Math.max(0, Math.round(params.shippingChargeInr));
  const feeAmount = Math.max(0, Math.round(params.codFeeInr ?? 50));
  const freeCodAt = Math.max(0, Math.round(params.codFreeThresholdInr ?? 10000));
  const codFeeInr =
    params.isCod && taxableAmountInr > 0 && feeAmount > 0 && (freeCodAt === 0 || taxableAmountInr < freeCodAt)
      ? feeAmount
      : 0;
  const totalInr = taxableAmountInr + gstInr + shippingInr + codFeeInr;

  return {
    subtotalInr,
    discountInr,
    taxableAmountInr,
    gstPercent: effectiveGstPercent,
    gstInr,
    shippingInr,
    codFeeInr,
    totalInr,
  };
}

export function isValidUpiId(vpa: string): boolean {
  const trimmed = vpa.trim().toLowerCase();
  return /^[a-z0-9.\-_]{2,64}@[a-z]{2,32}$/.test(trimmed);
}

export function isValidUtr(utr: string): boolean {
  return /^\d{12}$/.test(utr.trim());
}

export function formatOrderDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
