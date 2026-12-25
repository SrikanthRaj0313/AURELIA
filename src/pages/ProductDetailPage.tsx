import { ArrowLeft, Check, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react';
import { useState } from 'react';
import { ProductCard } from '../components/ProductCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import type { Product, RouteState } from '../types.ts';
import { formatInr } from '../utils/format.ts';

interface ProductDetailPageProps {
  product: Product;
  related: Product[];
  onNavigate: (next: RouteState) => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNowWithUpi: (product: Product, qty: number) => void;
}

export function ProductDetailPage({
  product,
  related,
  onNavigate,
  onAddToCart,
  onBuyNowWithUpi,
}: ProductDetailPageProps) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    onAddToCart(product, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  const hasDiscount = product.mrpInr > product.finalPriceInr;
  const savingsPct = hasDiscount
    ? Math.round(((product.mrpInr - product.finalPriceInr) / product.mrpInr) * 100)
    : 0;

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-8 sm:py-10 sm:px-6 lg:px-8 lg:py-14">
      <button
        type="button"
        onClick={() => onNavigate({ route: 'shop', category: product.categorySlug })}
        className="inline-flex items-center gap-2 text-xs text-[#625A50] hover:text-[#1F1B16] transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to {product.categoryName}</span>
      </button>

      {/* Contiguous Purchase Module */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-start">
        <div className="lg:col-span-7">
          <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAE1D3]">
            <SafeImage
              src={product.imageUrl}
              alt={product.name}
              fallbackTitle={product.name}
              objectPositionClass={product.imagePosition}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#1F1B16]/10 pt-5 text-xs">
            <div>
              <p className="text-[#8A8074]">Finish</p>
              <p className="mt-1 font-medium text-[#1F1B16]">{product.plating}</p>
            </div>
            <div>
              <p className="text-[#8A8074]">Stone</p>
              <p className="mt-1 font-medium text-[#1F1B16]">{product.stone}</p>
            </div>
            <div>
              <p className="text-[#8A8074]">Base Metal</p>
              <p className="mt-1 font-medium text-[#1F1B16]">{product.baseMetal}</p>
            </div>
            <div>
              <p className="text-[#8A8074]">Weight</p>
              <p className="mt-1 font-medium tabular-nums text-[#1F1B16]">
                {product.weightGrams.toFixed(1)} g
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <p className="text-xs text-[#8A8074]">
            {product.categoryName}
            <span aria-hidden="true"> · </span>
            <span className="font-mono">{product.sku}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-normal text-[#1F1B16] leading-tight">
            {product.name}
          </h1>

          <div className="mt-4 flex items-baseline gap-3 tabular-nums">
            <span className="text-2xl font-semibold text-[#1F1B16]">
              {formatInr(product.finalPriceInr)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-sm text-[#8A8074] line-through">
                  {formatInr(product.mrpInr)}
                </span>
                <span className="text-xs font-medium text-[#8F6D38]">Save {savingsPct}%</span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-[#8A8074]">
            {product.stock} in stock · Ready to dispatch
          </p>

          <p className="mt-5 text-sm leading-relaxed text-[#4F473E]">{product.description}</p>

          <div className="mt-6 flex items-center gap-4">
            <span className="text-xs text-[#625A50]">Quantity</span>
            <div className="inline-flex items-center border border-[#1F1B16]/20 bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2 text-sm hover:bg-[#F4EFE6] cursor-pointer"
              >
                −
              </button>
              <span className="w-10 text-center text-sm tabular-nums">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                className="px-3.5 py-2 text-sm hover:bg-[#F4EFE6] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => onBuyNowWithUpi(product, qty)}
              className="flex w-full items-center justify-center gap-2 bg-[#1F1B16] py-3.5 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] transition-colors cursor-pointer"
            >
              <Zap className="h-4 w-4 text-[#E8D8BE]" />
              <span>Buy Now · Pay via UPI</span>
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="flex w-full items-center justify-center gap-2 border border-[#1F1B16] bg-transparent py-3.5 text-sm font-medium text-[#1F1B16] hover:bg-[#F4EFE6] transition-colors cursor-pointer"
            >
              {added ? (
                <>
                  <Check className="h-4 w-4 text-[#8F6D38]" />
                  <span>Added to Shopping Bag</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  <span>Add to Bag</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-7 space-y-3 border-t border-[#1F1B16]/10 pt-5 text-xs text-[#625A50]">
            <p className="flex items-center gap-2.5">
              <Zap className="h-4 w-4 text-[#8F6D38] shrink-0" />
              <span>Instant zero-fee UPI QR, Google Pay, PhonePe, Paytm &amp; BHIM supported.</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-[#8F6D38] shrink-0" />
              <span>Complimentary insured shipping on orders above ₹5,000.</span>
            </p>
            <p className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#8F6D38] shrink-0" />
              <span>7-day exchange window and anti-tarnish care guarantee.</span>
            </p>
          </div>

          <div className="mt-7 border-t border-[#1F1B16]/10 pt-5">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-[#1F1B16]">
              Craftsmanship Details
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#4F473E] list-disc pl-5">
              {product.details.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-[#625A50]">
              <strong className="font-medium text-[#1F1B16]">Care:</strong> {product.careNote}
            </p>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20 border-t border-[#1F1B16]/10 pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Pair With</p>
              <h2 className="mt-1 font-display text-3xl text-[#1F1B16]">You may also adore</h2>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onOpen={(slug) => onNavigate({ route: 'product', slug })}
                onQuickAdd={(p) => onAddToCart(p, 1)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
