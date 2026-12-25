import { ArrowRight, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { CartItem, StoreConfig } from '../types.ts';
import { formatInr } from '../utils/format.ts';
import { SafeImage } from './SafeImage.tsx';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  storeConfig: StoreConfig;
  onClose: () => void;
  onUpdateQty: (productId: number, qty: number) => void;
  onRemove: (productId: number) => void;
  onCheckout: () => void;
  onContinueShopping: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  storeConfig,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout,
  onContinueShopping,
}: CartDrawerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.finalPriceInr * item.quantity, 0);
  const remainingForFreeShipping = Math.max(0, storeConfig.freeShippingThreshold - subtotal);
  const progressPct = Math.min(100, (subtotal / storeConfig.freeShippingThreshold) * 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-[#1F1B16]/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FAF7F2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1F1B16]/10 px-6 py-5">
          <div>
            <h2 className="font-display text-2xl text-[#1F1B16]">Shopping Bag</h2>
            <p className="text-xs text-[#8A8074] tabular-nums">
              {items.reduce((s, i) => s + i.quantity, 0)} selected piece
              {items.reduce((s, i) => s + i.quantity, 0) === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-2 -mr-2 text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="border-b border-[#1F1B16]/10 bg-[#F4EFE6] px-6 py-3">
            <p className="text-xs text-[#4F473E]">
              {remainingForFreeShipping > 0
                ? `Add ${formatInr(remainingForFreeShipping)} more for complimentary insured shipping.`
                : 'Your order qualifies for complimentary insured shipping.'}
            </p>
            <div className="mt-2 h-1 w-full bg-[#DDD1BE] overflow-hidden">
              <div
                className="h-full bg-[#8F6D38] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 stroke-[1.2] text-[#B5A998]" />
              <p className="mt-4 font-display text-2xl text-[#1F1B16]">Your bag is empty</p>
              <p className="mt-2 text-sm text-[#625A50] max-w-xs">
                Explore handcrafted 18K and 22K gold-plated pieces designed for effortless elegance.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onContinueShopping();
                }}
                className="mt-6 bg-[#1F1B16] px-6 py-3 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] transition-colors cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#1F1B16]/10">
              {items.map((item) => (
                <li key={item.productId} className="flex gap-4 py-4 first:pt-0">
                  <SafeImage
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    objectPositionClass={item.product.imagePosition}
                    className="h-24 w-20 object-cover bg-[#EAE1D3] shrink-0"
                  />
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-[#1F1B16] leading-snug">
                          {item.product.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemove(item.productId)}
                          aria-label={`Remove ${item.product.name}`}
                          className="p-1 text-[#8A8074] hover:text-[#9B3B2E] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-[#8A8074]">{item.product.plating}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#1F1B16]/15 bg-white">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                          className="px-2.5 py-1 text-xs text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-7 text-center text-xs tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                          className="px-2.5 py-1 text-xs text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-semibold tabular-nums text-[#1F1B16]">
                        {formatInr(item.product.finalPriceInr * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#1F1B16]/10 bg-white px-6 py-5 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#625A50]">Subtotal</span>
              <span className="text-lg font-semibold tabular-nums text-[#1F1B16]">
                {formatInr(subtotal)}
              </span>
            </div>
            <p className="text-xs text-[#8A8074]">
              {storeConfig.gstEnabled && storeConfig.gstPercent > 0
                ? `${storeConfig.gstPercent}% GST, shipping, and coupon discounts are calculated transparently at checkout. `
                : 'Shipping and coupon discounts are calculated transparently at checkout. '}
              {storeConfig.upiEnabled ? 'Seamless zero-fee UPI payment available.' : ''}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="flex w-full items-center justify-center gap-2 bg-[#1F1B16] py-3.5 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] transition-colors cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
