import { Search } from 'lucide-react';
import { useState } from 'react';
import { OrderReceipt } from '../components/OrderReceipt.tsx';
import type { OrderRecord, StoreConfig } from '../types.ts';
import { formatInrExact, formatOrderDate } from '../utils/format.ts';

interface OrdersPageProps {
  recentOrders: OrderRecord[];
  storeConfig: StoreConfig;
  onContinueShopping: () => void;
}

export function OrdersPage({
  recentOrders,
  storeConfig,
  onContinueShopping,
}: OrdersPageProps) {
  const [lookupInput, setLookupInput] = useState('AUR-2026-1042');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLookup = async (e?: React.FormEvent, codeOverride?: string) => {
    e?.preventDefault();
    const target = (codeOverride ?? lookupInput).trim().toUpperCase();
    if (!target) return;
    setError('');
    setLoading(true);
    try {
      const resp = await fetch(`/api/orders/${encodeURIComponent(target)}`);
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Order not found.');
        return;
      }
      setSelectedOrder(data.order);
    } catch {
      setError('Unable to fetch order right now.');
    } finally {
      setLoading(false);
    }
  };

  if (selectedOrder) {
    return (
      <div>
        <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 print:hidden">
          <button
            type="button"
            onClick={() => setSelectedOrder(null)}
            className="text-xs text-[#625A50] underline hover:text-[#1F1B16] cursor-pointer"
          >
            ← Back to Order Lookup
          </button>
        </div>
        <OrderReceipt
          order={selectedOrder}
          storeConfig={storeConfig}
          onContinueShopping={onContinueShopping}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="border-b border-[#1F1B16]/10 pb-6">
        <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Order Verification</p>
        <h1 className="mt-1.5 font-display text-4xl font-normal text-[#1F1B16]">
          Track Order &amp; UPI Receipts
        </h1>
        <p className="mt-2 text-sm text-[#625A50]">
          Enter your order number to verify payment status, UTR reference, and print your order
          receipt.
        </p>
      </div>

      <form onSubmit={handleLookup} className="mt-8 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#8A8074] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
            placeholder="AUR-2026-XXXX"
            className="w-full border border-[#1F1B16]/20 bg-white pl-10 pr-4 py-3 font-mono text-sm uppercase text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="bg-[#1F1B16] px-6 py-3 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? 'Searching...' : 'Find Order'}
        </button>
      </form>
      {error && <p className="mt-3 text-xs text-[#9B3B2E]">{error}</p>}

      {recentOrders.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-2xl text-[#1F1B16]">Recent Orders on This Device</h2>
          <div className="mt-4 divide-y divide-[#1F1B16]/10 border-t border-b border-[#1F1B16]/10">
            {recentOrders.map((order) => (
              <div
                key={order.orderNumber}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-mono text-sm font-medium text-[#1F1B16]">
                    {order.orderNumber}
                    <span className="ml-3 font-sans text-xs text-[#8F6D38]">
                      {order.paymentStatus.replace(/_/g, ' ')}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#625A50]">
                    {formatOrderDate(order.createdAt)} · {order.paymentMethod}
                    {order.utrNumber ? ` · UTR ${order.utrNumber}` : ''}
                    {order.courierPartner ? ` · ${order.courierPartner}` : ''}
                    {order.trackingNumber ? ` (${order.trackingNumber})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-semibold tabular-nums text-[#1F1B16]">
                    {formatInrExact(order.pricing.totalInr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="border border-[#1F1B16]/25 px-3.5 py-1.5 text-xs text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                  >
                    View Receipt
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
