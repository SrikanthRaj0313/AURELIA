import { CheckCircle2, Printer } from 'lucide-react';
import type { OrderRecord, StoreConfig } from '../types.ts';
import { formatInr, formatInrExact, formatOrderDate } from '../utils/format.ts';

interface OrderReceiptProps {
  order: OrderRecord;
  storeConfig: StoreConfig;
  onContinueShopping: () => void;
  onTrackOrders?: () => void;
}

export function OrderReceipt({
  order,
  storeConfig,
  onContinueShopping,
  onTrackOrders,
}: OrderReceiptProps) {
  const paymentLabel =
    order.paymentMethod === 'UPI'
      ? `UPI Instant Pay${order.upiSubMethod ? ` (${order.upiSubMethod.toUpperCase()})` : ''}`
      : order.paymentMethod === 'COD'
        ? 'Cash on Delivery'
        : 'Card / NetBanking';

  const statusLabel =
    order.paymentStatus === 'PAID'
      ? 'Payment Verified'
      : order.paymentStatus === 'COD_CONFIRMED'
        ? 'Confirmed · Pay on Delivery'
        : 'Payment Pending';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12 sm:px-6">
      <div className="border border-[#1F1B16]/15 bg-white p-4 sm:p-8 md:p-10 print:border-none print:p-0">
        <div className="flex flex-col gap-4 border-b border-[#1F1B16]/10 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#8F6D38]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{statusLabel}</span>
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-normal text-[#1F1B16]">
              Order {order.orderNumber} Confirmed
            </h1>
            <p className="mt-1 text-xs text-[#625A50]">
              Placed on {formatOrderDate(order.createdAt)} ·{' '}
              {order.pricing.gstInr > 0
                ? `Tax Invoice (${order.pricing.gstPercent}% GST)`
                : 'Order Receipt'}
            </p>
          </div>
          <p className="font-display text-2xl tracking-[0.2em] text-[#1F1B16]">AURELIA</p>
        </div>

        {/* Key Details */}
        <div className="mt-6 grid grid-cols-1 gap-6 border-b border-[#1F1B16]/10 pb-6 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-xs text-[#8A8074]">Shipping To</p>
            <p className="mt-1 font-medium text-[#1F1B16]">
              {order.shippingAddress.recipientName}
            </p>
            <p className="mt-0.5 text-[#4F473E] leading-relaxed">
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.state} –{' '}
              {order.shippingAddress.pincode}
            </p>
            <p className="mt-1 text-xs tabular-nums text-[#625A50]">
              Phone: +91 {order.shippingAddress.phone}
            </p>
          </div>

          <div className="sm:text-right">
            <p className="text-xs text-[#8A8074]">Payment Summary</p>
            <p className="mt-1 font-medium text-[#1F1B16]">{paymentLabel}</p>
            {order.utrNumber && (
              <p className="mt-1 text-xs font-mono tabular-nums text-[#4F473E]">
                UTR / Ref: {order.utrNumber}
              </p>
            )}
            <p className="mt-1 text-xs text-[#625A50]">
              Fulfilment: <span className="text-[#1F1B16]">{order.orderStatus.replace(/_/g, ' ')}</span>
            </p>
            {(order.courierPartner || order.trackingNumber) && (
              <p className="mt-1 text-xs text-[#4F473E]">
                Courier:{' '}
                <span className="font-medium text-[#1F1B16]">
                  {order.courierPartner || 'Assigned'}
                </span>
                {order.trackingNumber && (
                  <>
                    {' '}
                    · <span className="font-mono tabular-nums">{order.trackingNumber}</span>
                  </>
                )}
                {order.courierTrackingUrl && (
                  <>
                    {' '}
                    ·{' '}
                    <a
                      href={order.courierTrackingUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-[#8F6D38] underline hover:text-[#1F1B16]"
                    >
                      Track Shipment
                    </a>
                  </>
                )}
              </p>
            )}
            <p className="mt-1 text-xs text-[#8A8074]">{storeConfig.atelierAddress}</p>
          </div>
        </div>

        {/* Itemized Pieces */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[300px] text-sm">
            <thead>
              <tr className="border-b border-[#1F1B16]/10 text-left text-xs text-[#8A8074]">
                <th className="pb-2.5 font-normal">Piece</th>
                <th className="pb-2.5 font-normal text-center">Qty</th>
                <th className="pb-2.5 font-normal text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F1B16]/8">
              {order.items.map((item) => (
                <tr key={item.productId}>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-[#1F1B16]">{item.name}</p>
                    <p className="text-xs text-[#8A8074]">
                      {item.plating} · {item.sku}
                    </p>
                  </td>
                  <td className="py-3 text-center tabular-nums text-[#4F473E]">{item.quantity}</td>
                  <td className="py-3 text-right tabular-nums text-[#1F1B16]">
                    {formatInr(item.lineTotalInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-6 border-t border-[#1F1B16]/10 pt-5 space-y-2 text-sm sm:ml-auto sm:max-w-xs">
          <div className="flex justify-between text-[#625A50]">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatInr(order.pricing.subtotalInr)}</span>
          </div>
          {order.pricing.discountInr > 0 && (
            <div className="flex justify-between text-[#8F6D38]">
              <span>Coupon ({order.couponCode})</span>
              <span className="tabular-nums">−{formatInr(order.pricing.discountInr)}</span>
            </div>
          )}
          {order.pricing.gstInr > 0 && (
            <div className="flex justify-between text-[#625A50]">
              <span>GST ({order.pricing.gstPercent}%)</span>
              <span className="tabular-nums">{formatInr(order.pricing.gstInr)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#625A50]">
            <span>Shipping</span>
            <span className="tabular-nums">
              {order.pricing.shippingInr === 0 ? 'Free' : formatInr(order.pricing.shippingInr)}
            </span>
          </div>
          {order.pricing.codFeeInr > 0 && (
            <div className="flex justify-between text-[#625A50]">
              <span>COD Handling</span>
              <span className="tabular-nums">{formatInr(order.pricing.codFeeInr)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-[#1F1B16]/15 pt-3 text-base font-semibold text-[#1F1B16]">
            <span>Total Paid</span>
            <span className="tabular-nums">{formatInrExact(order.pricing.totalInr)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#1F1B16]/10 pt-6 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 border border-[#1F1B16]/25 px-4 py-2.5 text-xs font-medium text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{order.pricing.gstInr > 0 ? 'Print GST Invoice' : 'Print Receipt'}</span>
          </button>
          <div className="flex items-center gap-3">
            {onTrackOrders && (
              <button
                type="button"
                onClick={onTrackOrders}
                className="px-4 py-2.5 text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
              >
                View Order History
              </button>
            )}
            <button
              type="button"
              onClick={onContinueShopping}
              className="bg-[#1F1B16] px-6 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
