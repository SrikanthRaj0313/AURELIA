import {
  ArrowLeft,
  Banknote,
  CreditCard,
  QrCode,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { OrderReceipt } from '../components/OrderReceipt.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { UpiPaymentPanel } from '../components/UpiPaymentPanel.tsx';
import type {
  CartItem,
  Coupon,
  OrderRecord,
  PaymentMethod,
  ShippingAddress,
  StoreConfig,
  UpiSubMethod,
} from '../types.ts';
import {
  calculateCouponDiscount,
  computeOrderPricing,
  formatInr,
  formatInrExact,
  isValidUpiId,
} from '../utils/format.ts';

interface CheckoutPageProps {
  items: CartItem[];
  activeCoupons: Coupon[];
  storeConfig: StoreConfig;
  initialPaymentMethod?: PaymentMethod;
  onOrderConfirmed: (order: OrderRecord) => void;
  onBackToShop: () => void;
  onViewOrders: () => void;
}

const INDIAN_STATES = [
  'Telangana',
  'Andhra Pradesh',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Delhi',
  'Gujarat',
  'Rajasthan',
  'West Bengal',
  'Kerala',
  'Uttar Pradesh',
  'Madhya Pradesh',
  'Punjab',
  'Haryana',
];

const VPA_HANDLES = ['@okicici', '@okhdfcbank', '@okaxis', '@ybl', '@ibl', '@paytm'];

export function CheckoutPage({
  items,
  activeCoupons,
  storeConfig,
  initialPaymentMethod = 'UPI',
  onOrderConfirmed,
  onBackToShop,
  onViewOrders,
}: CheckoutPageProps) {
  const [address, setAddress] = useState<ShippingAddress>({
    recipientName: '',
    phone: '',
    email: '',
    line1: '',
    line2: '',
    city: '',
    state: 'Telangana',
    pincode: '',
  });
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ text: string; isError: boolean } | null>(null);

  const defaultMethod: PaymentMethod = storeConfig.upiEnabled
    ? initialPaymentMethod === 'COD' && storeConfig.codEnabled
      ? 'COD'
      : 'UPI'
    : storeConfig.codEnabled
      ? 'COD'
      : storeConfig.cardsEnabled
        ? 'CARD_NETBANKING'
        : 'UPI';

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultMethod);
  const [upiSubMethod, setUpiSubMethod] = useState<UpiSubMethod>('qr');
  const [payerVpa, setPayerVpa] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingUpiOrder, setPendingUpiOrder] = useState<OrderRecord | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const subtotalInr = items.reduce((sum, i) => sum + i.product.finalPriceInr * i.quantity, 0);
  const discountInr = calculateCouponDiscount(subtotalInr, appliedCoupon);
  const pricing = computeOrderPricing({
    subtotalInr,
    discountInr,
    freeShippingThreshold: storeConfig.freeShippingThreshold,
    shippingChargeInr: storeConfig.shippingChargeInr,
    gstEnabled: storeConfig.gstEnabled,
    gstPercent: storeConfig.gstPercent,
    isCod: paymentMethod === 'COD',
    codFeeInr: storeConfig.codFeeInr,
    codFreeThresholdInr: storeConfig.codFreeThresholdInr,
  });

  if (confirmedOrder) {
    return (
      <OrderReceipt
        order={confirmedOrder}
        storeConfig={storeConfig}
        onContinueShopping={onBackToShop}
        onTrackOrders={onViewOrders}
      />
    );
  }

  if (items.length === 0 && !pendingUpiOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl text-[#1F1B16]">Your shopping bag is empty</h1>
        <p className="mt-3 text-sm text-[#625A50]">
          Add gold-plated designs to proceed to our seamless UPI checkout.
        </p>
        <button
          type="button"
          onClick={onBackToShop}
          className="mt-6 bg-[#1F1B16] px-6 py-3 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] cursor-pointer"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  const handleApplyCoupon = async (codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    setCouponMsg(null);
    if (!code) return;
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalInr }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAppliedCoupon(null);
        setCouponMsg({ text: data.error || 'Coupon could not be applied.', isError: true });
        return;
      }
      setCouponInput(code);
      setAppliedCoupon(data.coupon);
      setCouponMsg({
        text: `Applied ${data.coupon.code} — saved ${formatInr(data.coupon.discountInr)}.`,
        isError: false,
      });
    } catch {
      setCouponMsg({ text: 'Unable to validate coupon right now.', isError: true });
    }
  };

  const appendHandle = (handle: string) => {
    const base = payerVpa.split('@')[0].trim() || 'yourname';
    setPayerVpa(`${base}${handle}`);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (paymentMethod === 'UPI' && upiSubMethod === 'vpa' && !isValidUpiId(payerVpa)) {
      setError('Please enter a valid UPI ID (for example, name@okicici or 9876543210@ybl).');
      return;
    }

    setSubmitting(true);
    const payload = {
      items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      shippingAddress: address,
      couponCode: appliedCoupon?.code || null,
      notes,
    };

    try {
      if (paymentMethod === 'UPI') {
        const resp = await fetch('/api/orders/initiate-upi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            upiSubMethod,
            payerVpa: upiSubMethod === 'vpa' ? payerVpa.trim().toLowerCase() : null,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setError(data.error || 'Unable to start UPI payment.');
          return;
        }
        setPendingUpiOrder(data.order);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (paymentMethod === 'COD') {
        const resp = await fetch('/api/orders/checkout-cod', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setError(data.error || 'Unable to confirm Cash on Delivery order.');
          return;
        }
        setConfirmedOrder(data.order);
        onOrderConfirmed(data.order);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // Card / NetBanking via Razorpay (if live keys configured)
      const resp = await fetch('/api/orders/create-razorpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(
          data.error ||
            'Card / NetBanking gateway is not configured yet. Please choose UPI Instant Pay for zero-fee checkout.'
        );
        return;
      }
      setError('Razorpay order initialized. Switch to UPI Instant Pay for instant preview confirmation.');
    } catch {
      setError('Network error. Please verify your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-8 sm:py-10 sm:px-6 lg:px-8 lg:py-14">
      <button
        type="button"
        onClick={pendingUpiOrder ? () => setPendingUpiOrder(null) : onBackToShop}
        className="inline-flex items-center gap-2 text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{pendingUpiOrder ? 'Back to Payment Options' : 'Continue Shopping'}</span>
      </button>

      <div className="mt-6 border-b border-[#1F1B16]/10 pb-5">
        <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Secure Checkout</p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl font-normal text-[#1F1B16]">
          {pendingUpiOrder ? 'Complete UPI Transaction' : 'Delivery & Payment Mode'}
        </h1>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:gap-10 lg:grid-cols-12 items-start">
        {/* Left Main Area */}
        <div className="lg:col-span-7">
          {pendingUpiOrder ? (
            <UpiPaymentPanel
              order={pendingUpiOrder}
              initialSubMethod={upiSubMethod}
              onPaymentVerified={(verified) => {
                setPendingUpiOrder(null);
                setConfirmedOrder(verified);
                onOrderConfirmed(verified);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onCancel={() => setPendingUpiOrder(null)}
            />
          ) : (
            <form onSubmit={handlePlaceOrder} className="space-y-6 sm:space-y-8">
              {/* Step 1: Shipping Details */}
              <section className="border border-[#1F1B16]/10 bg-white p-4 sm:p-6 md:p-8 space-y-4">
                <h2 className="font-display text-2xl text-[#1F1B16]">01. Delivery Address</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs text-[#625A50]">
                    Recipient Full Name *
                    <input
                      required
                      value={address.recipientName}
                      onChange={(e) => setAddress({ ...address, recipientName: e.target.value })}
                      placeholder="e.g. Kavya Sharma"
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs text-[#625A50]">
                    10-Digit Mobile Number *
                    <input
                      required
                      inputMode="tel"
                      maxLength={10}
                      value={address.phone}
                      onChange={(e) =>
                        setAddress({
                          ...address,
                          phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                        })
                      }
                      placeholder="9848012345"
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block text-xs text-[#625A50]">
                  Email (for order receipt copy)
                  <input
                    type="email"
                    value={address.email}
                    onChange={(e) => setAddress({ ...address, email: e.target.value })}
                    placeholder="kavya@example.com"
                    className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                  />
                </label>

                <label className="block text-xs text-[#625A50]">
                  House No., Building &amp; Street *
                  <input
                    required
                    value={address.line1}
                    onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                    placeholder="Flat 402, Lotus Residency, Road No. 12"
                    className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block text-xs text-[#625A50]">
                    City *
                    <input
                      required
                      value={address.city}
                      onChange={(e) => setAddress({ ...address, city: e.target.value })}
                      placeholder="Hyderabad"
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs text-[#625A50]">
                    State *
                    <select
                      value={address.state}
                      onChange={(e) => setAddress({ ...address, state: e.target.value })}
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    >
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs text-[#625A50]">
                    Pincode *
                    <input
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={address.pincode}
                      onChange={(e) =>
                        setAddress({
                          ...address,
                          pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                        })
                      }
                      placeholder="500034"
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block text-xs text-[#625A50]">
                  Gift Note or Delivery Preference (Optional)
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add a handwritten card message..."
                    className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                  />
                </label>
              </section>

              {/* Step 2: Payment Mode Selection */}
              <section className="border border-[#1F1B16]/10 bg-white p-4 sm:p-6 md:p-8 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-2xl text-[#1F1B16]">02. Payment Mode</h2>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#8F6D38]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>256-bit secured</span>
                  </span>
                </div>

                <div className="space-y-3">
                  {/* Option 1: UPI Instant Pay */}
                  {storeConfig.upiEnabled && (
                  <div
                    className={`border transition-colors ${
                      paymentMethod === 'UPI'
                        ? 'border-[#1F1B16] bg-[#FAF7F2]'
                        : 'border-[#1F1B16]/15 bg-white hover:border-[#1F1B16]/35'
                    }`}
                  >
                    <label className="flex items-start gap-3.5 p-4 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'UPI'}
                        onChange={() => setPaymentMethod('UPI')}
                        className="mt-1 accent-[#1F1B16]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F1B16]">
                            <Zap className="h-4 w-4 text-[#8F6D38]" />
                            UPI Instant Pay
                          </span>
                          <span className="text-xs font-medium text-[#8F6D38]">
                            Recommended · Zero Fee
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#625A50]">
                          Google Pay · PhonePe · Paytm · BHIM · Dynamic NPCI QR Code
                        </p>
                      </div>
                    </label>

                    {paymentMethod === 'UPI' && (
                      <div className="border-t border-[#1F1B16]/10 px-4 pb-4 pt-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {[
                            { id: 'qr' as const, label: 'Dynamic QR Code', icon: QrCode },
                            { id: 'vpa' as const, label: 'UPI ID / Collect', icon: Zap },
                            { id: 'intent' as const, label: 'Open UPI App', icon: Smartphone },
                          ].map((sub) => {
                            const Icon = sub.icon;
                            const active = upiSubMethod === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => setUpiSubMethod(sub.id)}
                                className={`flex items-center justify-center gap-2 border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'border-[#1F1B16] bg-[#1F1B16] text-[#FAF7F2]'
                                    : 'border-[#1F1B16]/15 bg-white text-[#4F473E] hover:border-[#1F1B16]/40'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {upiSubMethod === 'vpa' && (
                          <div className="space-y-2.5">
                            <label className="block text-xs text-[#625A50]">
                              Enter your UPI ID (VPA)
                              <input
                                value={payerVpa}
                                onChange={(e) => setPayerVpa(e.target.value.trim())}
                                placeholder="name@okicici"
                                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-white px-3.5 py-2.5 font-mono text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                              />
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {VPA_HANDLES.map((h) => (
                                <button
                                  key={h}
                                  type="button"
                                  onClick={() => appendHandle(h)}
                                  className="border border-[#1F1B16]/15 bg-white px-2.5 py-1 font-mono text-[11px] text-[#4F473E] hover:border-[#8F6D38] hover:text-[#1F1B16] cursor-pointer"
                                >
                                  {h}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  )}

                  {/* Option 2: Cards / NetBanking */}
                  {storeConfig.cardsEnabled && (
                  <label
                    className={`flex items-start gap-3.5 border p-4 cursor-pointer transition-colors ${
                      paymentMethod === 'CARD_NETBANKING'
                        ? 'border-[#1F1B16] bg-[#FAF7F2]'
                        : 'border-[#1F1B16]/15 bg-white hover:border-[#1F1B16]/35'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'CARD_NETBANKING'}
                      onChange={() => setPaymentMethod('CARD_NETBANKING')}
                      className="mt-1 accent-[#1F1B16]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-medium text-[#1F1B16]">
                          <CreditCard className="h-4 w-4 text-[#8F6D38]" />
                          Credit / Debit Card &amp; NetBanking
                        </span>
                        <span className="text-xs text-[#8A8074]">
                          {storeConfig.razorpayConfigured ? 'Razorpay Live' : 'Requires Gateway Key'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#625A50]">
                        Visa, Mastercard, RuPay &amp; major Indian banks via Razorpay.
                      </p>
                    </div>
                  </label>
                  )}

                  {/* Option 3: Cash on Delivery */}
                  {storeConfig.codEnabled && (
                  <label
                    className={`flex items-start gap-3.5 border p-4 cursor-pointer transition-colors ${
                      paymentMethod === 'COD'
                        ? 'border-[#1F1B16] bg-[#FAF7F2]'
                        : 'border-[#1F1B16]/15 bg-white hover:border-[#1F1B16]/35'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="mt-1 accent-[#1F1B16]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-medium text-[#1F1B16]">
                          <Banknote className="h-4 w-4 text-[#8F6D38]" />
                          Cash on Delivery (COD)
                        </span>
                        <span className="text-xs text-[#8A8074]">
                          {storeConfig.codFeeInr === 0 ||
                          (storeConfig.codFreeThresholdInr > 0 &&
                            pricing.taxableAmountInr >= storeConfig.codFreeThresholdInr)
                            ? 'Free'
                            : `${formatInr(storeConfig.codFeeInr)} fee${
                                storeConfig.codFreeThresholdInr > 0
                                  ? ` below ${formatInr(storeConfig.codFreeThresholdInr)}`
                                  : ''
                              }`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#625A50]">
                        Pay by cash or UPI to the courier partner upon arrival.
                      </p>
                    </div>
                  </label>
                  )}

                  {!storeConfig.upiEnabled && !storeConfig.codEnabled && !storeConfig.cardsEnabled && (
                    <p className="border border-[#9B3B2E]/25 bg-[#FBF2F0] px-4 py-3 text-xs text-[#7A291F]">
                      No payment modes are currently enabled. Enable UPI or Cash on Delivery in
                      Payment Ledger → Payment &amp; Store Settings.
                    </p>
                  )}
                </div>

                {error && (
                  <p className="border border-[#9B3B2E]/25 bg-[#FBF2F0] px-4 py-3 text-xs text-[#7A291F]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#1F1B16] py-4 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? 'Preparing secure payment...'
                    : paymentMethod === 'UPI'
                      ? `Proceed to Pay ${formatInrExact(pricing.totalInr)} via UPI`
                      : paymentMethod === 'COD'
                        ? `Confirm Cash on Delivery Order (${formatInrExact(pricing.totalInr)})`
                        : `Continue to Card Payment (${formatInrExact(pricing.totalInr)})`}
                </button>
              </section>
            </form>
          )}
        </div>

        {/* Right Sticky Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 border border-[#1F1B16]/10 bg-[#F4EFE6] p-4 sm:p-6 md:p-8 space-y-6">
          <h2 className="font-display text-2xl text-[#1F1B16]">Order Summary</h2>

          <ul className="divide-y divide-[#1F1B16]/10">
            {(pendingUpiOrder ? pendingUpiOrder.items : items.map((i) => ({
              productId: i.productId,
              name: i.product.name,
              plating: i.product.plating,
              imageUrl: i.product.imageUrl,
              quantity: i.quantity,
              lineTotalInr: i.product.finalPriceInr * i.quantity,
            }))).map((item) => (
              <li key={item.productId} className="flex items-center gap-3.5 py-3 first:pt-0">
                <SafeImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-16 w-16 object-cover bg-[#EAE1D3] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#1F1B16] truncate">{item.name}</p>
                  <p className="text-xs text-[#625A50]">
                    {item.plating} · Qty {item.quantity}
                  </p>
                </div>
                <span className="text-sm font-medium tabular-nums text-[#1F1B16]">
                  {formatInr(item.lineTotalInr)}
                </span>
              </li>
            ))}
          </ul>

          {!pendingUpiOrder && (
            <div className="border-t border-[#1F1B16]/10 pt-4 space-y-2.5">
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. AURELIA10)"
                  className="flex-1 border border-[#1F1B16]/20 bg-white px-3 py-2 font-mono text-xs uppercase text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleApplyCoupon()}
                  className="border border-[#1F1B16] bg-white px-4 py-2 text-xs font-medium text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                >
                  Apply
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeCoupons.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleApplyCoupon(c.code)}
                    className="text-[11px] font-mono text-[#625A50] underline hover:text-[#1F1B16] cursor-pointer"
                  >
                    {c.code}
                  </button>
                ))}
              </div>
              {couponMsg && (
                <p className={`text-xs ${couponMsg.isError ? 'text-[#9B3B2E]' : 'text-[#8F6D38]'}`}>
                  {couponMsg.text}
                </p>
              )}
            </div>
          )}

          <div className="border-t border-[#1F1B16]/10 pt-4 space-y-2 text-sm">
            {(() => {
              const p = pendingUpiOrder ? pendingUpiOrder.pricing : pricing;
              return (
                <>
                  <div className="flex justify-between text-[#625A50]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatInr(p.subtotalInr)}</span>
                  </div>
                  {p.discountInr > 0 && (
                    <div className="flex justify-between text-[#8F6D38]">
                      <span>Discount</span>
                      <span className="tabular-nums">−{formatInr(p.discountInr)}</span>
                    </div>
                  )}
                  {p.gstInr > 0 && (
                    <div className="flex justify-between text-[#625A50]">
                      <span>GST ({p.gstPercent}%)</span>
                      <span className="tabular-nums">{formatInr(p.gstInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#625A50]">
                    <span>Insured Shipping</span>
                    <span className="tabular-nums">
                      {p.shippingInr === 0 ? 'Free' : formatInr(p.shippingInr)}
                    </span>
                  </div>
                  {p.codFeeInr > 0 && (
                    <div className="flex justify-between text-[#625A50]">
                      <span>COD Handling</span>
                      <span className="tabular-nums">{formatInr(p.codFeeInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#1F1B16]/15 pt-3 text-base font-semibold text-[#1F1B16]">
                    <span>Total Payable</span>
                    <span className="tabular-nums">{formatInrExact(p.totalInr)}</span>
                  </div>
                </>
              );
            })()}
          </div>
        </aside>
      </div>
    </div>
  );
}
