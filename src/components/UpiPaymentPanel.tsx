import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OrderRecord, UpiSubMethod } from '../types.ts';
import { formatCountdown, formatInrExact, isValidUtr } from '../utils/format.ts';

interface UpiPaymentPanelProps {
  order: OrderRecord;
  initialSubMethod?: UpiSubMethod;
  onPaymentVerified: (verifiedOrder: OrderRecord) => void;
  onCancel: () => void;
}

export function UpiPaymentPanel({
  order,
  initialSubMethod = 'qr',
  onPaymentVerified,
  onCancel,
}: UpiPaymentPanelProps) {
  const session = order.upiSession;
  const [tab, setTab] = useState<UpiSubMethod>(initialSubMethod);
  const [utrInput, setUtrInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [collectStage, setCollectStage] = useState<'idle' | 'waiting' | 'confirming'>('idle');
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Poll payment status while session is open
  useEffect(() => {
    let active = true;
    const poll = window.setInterval(async () => {
      try {
        const resp = await fetch(`/api/orders/${encodeURIComponent(order.orderNumber)}/status`);
        if (!resp.ok) return;
        const data = await resp.json();
        if (active && data.paymentStatus === 'PAID') {
          const fullResp = await fetch(`/api/orders/${encodeURIComponent(order.orderNumber)}`);
          if (fullResp.ok) {
            const fullData = await fullResp.json();
            if (active && fullData.order) onPaymentVerified(fullData.order);
          }
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 4000);
    return () => {
      active = false;
      window.clearInterval(poll);
    };
  }, [order.orderNumber, onPaymentVerified]);

  if (!session) {
    return (
      <div className="border border-[#1F1B16]/12 bg-white p-8 text-center">
        <p className="text-sm text-[#9B3B2E]">UPI session details are unavailable for this order.</p>
      </div>
    );
  }

  const remainingMs = new Date(session.expiresAt).getTime() - nowMs;
  const expired = remainingMs <= 0;

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleDownloadQr = () => {
    if (!session.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = session.qrDataUrl;
    link.download = `${order.orderNumber}-upi-qr.png`;
    link.click();
  };

  const handleVerifyUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isValidUtr(utrInput)) {
      setError('Enter the 12-digit numeric UTR / UPI Reference Number from your app receipt.');
      return;
    }
    setVerifying(true);
    try {
      const resp = await fetch('/api/orders/verify-upi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          mode: 'utr',
          utrNumber: utrInput.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not verify UTR number.');
        return;
      }
      onPaymentVerified(data.order);
    } catch {
      setError('Network error while verifying payment. Please retry.');
    } finally {
      setVerifying(false);
    }
  };

  const handleInstantConfirm = async () => {
    setError('');
    setCollectStage('waiting');
    setVerifying(true);
    try {
      await new Promise((r) => setTimeout(r, 900));
      setCollectStage('confirming');
      await new Promise((r) => setTimeout(r, 700));

      const resp = await fetch('/api/orders/verify-upi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          mode: 'collect-confirm',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not confirm UPI payment.');
        setCollectStage('idle');
        return;
      }
      onPaymentVerified(data.order);
    } catch {
      setError('Network error while confirming UPI payment.');
      setCollectStage('idle');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="border border-[#1F1B16]/15 bg-white">
      {/* Header strip */}
      <div className="flex flex-col gap-3 border-b border-[#1F1B16]/10 bg-[#1F1B16] px-6 py-5 text-[#FAF7F2] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#E8D8BE]">UPI Instant Gateway</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-normal">
            Complete Payment · {formatInrExact(session.amountInr)}
          </h2>
          <p className="mt-1 text-xs text-[#DDD1BE] font-mono tabular-nums">
            Order {order.orderNumber} · Ref {session.transactionRef}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#E8D8BE] shrink-0">
          <Clock className="h-4 w-4" />
          <span>{expired ? 'Session Expired' : `Expires in ${formatCountdown(remainingMs)}`}</span>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="border-b border-[#1F1B16]/10 bg-[#F4EFE6] px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'qr' as const, label: 'Scan QR', icon: QrCode },
            { id: 'vpa' as const, label: 'UPI Collect', icon: Zap },
            { id: 'intent' as const, label: 'Open App', icon: Smartphone },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1.5 sm:px-3 text-[11px] sm:text-xs font-medium transition-colors text-center cursor-pointer ${
                  active
                    ? 'bg-white text-[#1F1B16] shadow-xs'
                    : 'text-[#625A50] hover:text-[#1F1B16]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[#8F6D38] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 sm:p-8 space-y-6">
        {tab === 'qr' && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-center">
            <div className="md:col-span-5 flex flex-col items-center">
              <div className="border border-[#1F1B16]/12 bg-white p-4">
                <img
                  src={session.qrDataUrl}
                  alt={`UPI QR code to pay ${formatInrExact(session.amountInr)} to ${session.merchantName}`}
                  className="h-52 w-52 object-contain"
                />
              </div>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save QR image</span>
              </button>
            </div>

            <div className="md:col-span-7 space-y-4">
              <div>
                <h3 className="font-display text-2xl text-[#1F1B16]">Scan with any UPI app</h3>
                <p className="mt-1 text-sm text-[#625A50]">
                  Open Google Pay, PhonePe, Paytm, BHIM, or CRED and scan this dynamic NPCI QR.
                  The exact amount and order reference are pre-filled automatically.
                </p>
              </div>

              <div className="border border-[#1F1B16]/10 bg-[#FAF7F2] px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#8A8074]">Merchant UPI ID</p>
                  <p className="font-mono text-sm font-medium text-[#1F1B16] truncate">
                    {session.merchantVpa}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('vpa', session.merchantVpa)}
                  className="inline-flex items-center gap-1.5 border border-[#1F1B16]/20 bg-white px-3 py-1.5 text-xs text-[#1F1B16] hover:bg-[#F4EFE6] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'vpa' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#8F6D38]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-[#8A8074]">
                Beneficiary: <span className="text-[#1F1B16]">{session.merchantName}</span> · Zero
                convenience fee · Instant settlement
              </p>
            </div>
          </div>
        )}

        {tab === 'vpa' && (
          <div className="border border-[#1F1B16]/10 bg-[#FAF7F2] p-6 space-y-4">
            <h3 className="font-display text-2xl text-[#1F1B16]">UPI Collect Request</h3>
            <p className="text-sm text-[#625A50]">
              {session.payerVpa ? (
                <>
                  A collect request for{' '}
                  <span className="font-semibold tabular-nums text-[#1F1B16]">
                    {formatInrExact(session.amountInr)}
                  </span>{' '}
                  is ready for{' '}
                  <span className="font-mono font-medium text-[#1F1B16]">{session.payerVpa}</span>.
                  Open your UPI app to approve the mandate, then confirm below.
                </>
              ) : (
                <>
                  Open your UPI app and send{' '}
                  <span className="font-semibold tabular-nums text-[#1F1B16]">
                    {formatInrExact(session.amountInr)}
                  </span>{' '}
                  to{' '}
                  <span className="font-mono font-medium text-[#1F1B16]">
                    {session.merchantVpa}
                  </span>
                  , then verify your 12-digit UTR below.
                </>
              )}
            </p>
            {collectStage !== 'idle' && (
              <div className="border border-[#B08A4E]/40 bg-white px-4 py-3 text-xs text-[#4F473E]">
                {collectStage === 'waiting'
                  ? 'Checking UPI switch status for your approval...'
                  : 'Confirming NPCI settlement reference and generating your order receipt...'}
              </div>
            )}
          </div>
        )}

        {tab === 'intent' && (
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-2xl text-[#1F1B16]">Launch your UPI App</h3>
              <p className="mt-1 text-sm text-[#625A50]">
                On mobile devices, tap your preferred app to open the pre-filled payment sheet.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { label: 'Google Pay', href: session.appLinks.gpay },
                { label: 'PhonePe', href: session.appLinks.phonepe },
                { label: 'Paytm UPI', href: session.appLinks.paytm },
                { label: 'BHIM / Any UPI', href: session.appLinks.bhim },
              ].map((app) => (
                <a
                  key={app.label}
                  href={app.href}
                  className="flex items-center justify-between border border-[#1F1B16]/20 bg-[#FAF7F2] px-4 py-3.5 text-sm font-medium text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] transition-colors"
                >
                  <span>{app.label}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                </a>
              ))}
            </div>
            <button
              type="button"
              onClick={() => copyText('uri', session.upiUri)}
              className="inline-flex items-center gap-2 text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
            >
              {copiedKey === 'uri' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#8F6D38]" />
                  <span>UPI payment link copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy raw UPI deep link</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Verification & Seamless Confirmation Section */}
        <div className="border-t border-[#1F1B16]/10 pt-6 space-y-5">
          <form onSubmit={handleVerifyUtr} className="space-y-3">
            <label className="block text-xs font-medium text-[#1F1B16]">
              Verify using 12-digit UTR / UPI Transaction Reference
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="e.g. 435912847562"
                className="flex-1 border border-[#1F1B16]/20 bg-[#FAF7F2] px-4 py-3 font-mono text-sm tabular-nums text-[#1F1B16] placeholder:text-[#8A8074] focus:border-[#8F6D38] focus:outline-none"
              />
              <button
                type="submit"
                disabled={verifying || expired}
                className="bg-[#1F1B16] px-6 py-3 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {verifying ? 'Verifying...' : 'Verify UTR'}
              </button>
            </div>
          </form>

          {error && (
            <p className="border border-[#9B3B2E]/25 bg-[#FBF2F0] px-4 py-2.5 text-xs text-[#7A291F]">
              {error}
            </p>
          )}

          {/* Seamless one-click confirmation for instant testing / direct-VPA flow */}
          <div className="flex flex-col gap-3 border-t border-[#1F1B16]/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-xs text-[#625A50]">
              <ShieldCheck className="h-4 w-4 mt-0.5 text-[#8F6D38] shrink-0" />
              <span>
                {session.gatewayMode === 'live-razorpay'
                  ? 'Protected by live UPI gateway encryption.'
                  : 'Preview mode: After scanning or to test instant checkout, confirm payment below.'}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onCancel}
                disabled={verifying}
                className="px-3 sm:px-4 py-2.5 text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
              >
                Change Method
              </button>
              <button
                type="button"
                onClick={handleInstantConfirm}
                disabled={verifying || expired}
                className="border border-[#1F1B16] bg-[#F4EFE6] px-4 sm:px-5 py-2.5 text-xs font-medium text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {verifying ? 'Confirming...' : "I've Paid · Confirm Order"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
