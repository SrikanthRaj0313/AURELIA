import { ArrowRight, Check, Copy, ShieldCheck, Sparkles, Truck, Zap } from 'lucide-react';
import { useState } from 'react';
import { ProductCard } from '../components/ProductCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { HERO_IMAGE_URL } from '../catalog.ts';
import type { Banner, Category, Coupon, Product, RouteState } from '../types.ts';
import { formatInr } from '../utils/format.ts';

interface HomePageProps {
  categories: Category[];
  featuredProducts: Product[];
  totalProducts: number;
  activeCoupons: Coupon[];
  heroBanner?: Banner | null;
  onNavigate: (next: RouteState) => void;
  onQuickAdd: (product: Product) => void;
}

export function HomePage({
  categories,
  featuredProducts,
  totalProducts,
  activeCoupons,
  heroBanner,
  onNavigate,
  onQuickAdd,
}: HomePageProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const welcomeCoupon = activeCoupons[0];
  const heroImage = heroBanner?.imageUrl || HERO_IMAGE_URL;
  const heroTitle =
    heroBanner?.title || 'Luminous heritage, shaped for quiet everyday grace';
  const heroSubtitle =
    heroBanner?.subtitle ||
    'Hand-finished 18K and 22K anti-tarnish gold-plated jewellery crafted with AAA cubic zirconia, freshwater pearls, and Kundan artistry.';
  const heroCta = heroBanner?.ctaText || 'Explore Collection';

  const handleCopyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="bg-[#FAF7F2]">
      {/* 1. Editorial Hero Campaign */}
      <section className="relative w-full overflow-hidden bg-[#1F1B16]">
        <div className="relative min-h-[460px] sm:min-h-[540px] md:min-h-[600px] lg:min-h-[640px] 2xl:min-h-[720px] w-full flex items-end">
          <SafeImage
            src={heroImage}
            alt="AURELIA 22K gold-plated Kundan bridal choker and chandelier earrings on travertine stone"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1F1B16]/85 via-[#1F1B16]/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1F1B16]/70 via-transparent to-transparent" />

          <div className="relative z-10 mx-auto w-full max-w-7xl 2xl:max-w-[1440px] px-4 pb-10 pt-20 sm:px-6 sm:pb-14 sm:pt-24 md:pb-16 lg:px-8">
            <div className="max-w-xl">
              <p className="text-xs tracking-[0.22em] text-[#EAE1D3]">
                AURELIA · Jaipur &amp; Mumbai Atelier
              </p>
              <h1
                className="mt-3 font-display text-3xl sm:text-5xl lg:text-6xl font-normal leading-[1.08] text-[#FAF7F2]"
                style={{ textWrap: 'balance' }}
              >
                {heroTitle}
              </h1>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#F4EFE6]/90 max-w-md">
                {heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate({ route: 'shop', filter: 'all' })}
                  className="inline-flex items-center gap-2 bg-[#FAF7F2] px-6 py-3 text-sm font-medium text-[#1F1B16] hover:bg-[#EAE1D3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{heroCta}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ route: 'shop', category: 'jewellery-sets' })}
                  className="py-2 text-sm text-[#FAF7F2] border-b border-[#B08A4E] hover:text-[#EAE1D3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View Bridal Sets
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Service Strip */}
      <section className="border-b border-[#1F1B16]/10 bg-[#F4EFE6]">
        <div className="mx-auto grid max-w-7xl 2xl:max-w-[1440px] grid-cols-2 gap-4 sm:gap-6 px-4 py-5 sm:py-6 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex items-start gap-3">
            <Sparkles className="h-4 w-4 mt-0.5 text-[#8F6D38] shrink-0" />
            <div>
              <p className="text-sm font-medium text-[#1F1B16]">Anti-Tarnish Finish</p>
              <p className="text-xs text-[#625A50]">18K &amp; 22K micron plating</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Zap className="h-4 w-4 mt-0.5 text-[#8F6D38] shrink-0" />
            <div>
              <p className="text-sm font-medium text-[#1F1B16]">Instant UPI Gateway</p>
              <p className="text-xs text-[#625A50]">GPay, PhonePe, Paytm &amp; QR</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Truck className="h-4 w-4 mt-0.5 text-[#8F6D38] shrink-0" />
            <div>
              <p className="text-sm font-medium text-[#1F1B16]">Insured Delivery</p>
              <p className="text-xs text-[#625A50]">Complimentary above ₹5,000</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-4 w-4 mt-0.5 text-[#8F6D38] shrink-0" />
            <div>
              <p className="text-sm font-medium text-[#1F1B16]">7-Day Exchange</p>
              <p className="text-xs text-[#625A50]">Transparent digital receipt</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Collection Grid */}
      <section className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#1F1B16]/10 pb-6">
          <div>
            <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Signature Edit</p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-normal text-[#1F1B16]">
              Curated Pieces
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ route: 'shop', filter: 'all' })}
            className="inline-flex items-center gap-1.5 text-sm text-[#1F1B16] border-b border-[#1F1B16]/30 pb-0.5 hover:border-[#8F6D38] hover:text-[#8F6D38] transition-colors self-start sm:self-auto cursor-pointer"
          >
            <span>Shop all {totalProducts} designs</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
          {featuredProducts.slice(0, 6).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpen={(slug) => onNavigate({ route: 'product', slug })}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </section>

      {/* 3. Craftsmanship & Category Strip */}
      <section className="border-t border-[#1F1B16]/10 bg-[#F4EFE6]">
        <div className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Shop by Silhouette</p>
                <h2
                  className="mt-2 font-display text-3xl sm:text-4xl font-normal text-[#1F1B16] leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Six ateliers, one timeless warm gold finish
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#625A50]">
                  Every AURELIA piece undergoes multi-stage micron plating over skin-safe brass or
                  stainless steel cores, giving you heirloom radiance without compromise.
                </p>
              </div>

              <div className="mt-8 divide-y divide-[#1F1B16]/10 border-t border-b border-[#1F1B16]/10">
                {categories.map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onNavigate({ route: 'shop', category: cat.slug })}
                    className="group flex w-full items-center justify-between py-3.5 text-left transition-colors hover:text-[#8F6D38] cursor-pointer"
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span className="font-mono text-xs text-[#8A8074] tabular-nums">
                        0{idx + 1}
                      </span>
                      <span className="font-display text-xl text-[#1F1B16] group-hover:text-[#8F6D38]">
                        {cat.name}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#8A8074] transition-transform group-hover:translate-x-1 group-hover:text-[#8F6D38]" />
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {categories.slice(0, 2).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate({ route: 'shop', category: cat.slug })}
                  className="group relative flex flex-col overflow-hidden bg-[#EAE1D3] text-left cursor-pointer"
                >
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-56 sm:h-full sm:min-h-[260px] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1F1B16]/75 via-[#1F1B16]/15 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-5">
                    <p className="font-display text-2xl text-[#FAF7F2]">{cat.name}</p>
                    <p className="mt-1 text-xs text-[#EAE1D3]/90 line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                </button>
              ))}
              <button
                type="button"
                onClick={() => onNavigate({ route: 'shop', category: 'jewellery-sets' })}
                className="sm:col-span-2 group relative overflow-hidden bg-[#EAE1D3] text-left cursor-pointer"
              >
                <SafeImage
                  src={categories[5]?.imageUrl || HERO_IMAGE_URL}
                  alt="Bridal Kundan Sets"
                  className="h-64 sm:h-72 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#1F1B16]/80 via-[#1F1B16]/35 to-transparent" />
                <div className="absolute bottom-0 left-0 p-6 max-w-md">
                  <p className="text-xs tracking-[0.2em] text-[#EAE1D3]">Bridal Heritage</p>
                  <p className="mt-1 font-display text-3xl text-[#FAF7F2]">
                    Kundan &amp; Polki-Style Sets
                  </p>
                  <p className="mt-1.5 text-xs text-[#F4EFE6]/85">
                    Paired chokers and jhumkas presented in velvet keepsake trunks.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Private Privilege Coupon Band */}
      {welcomeCoupon && (
        <section className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 border border-[#1F1B16]/12 bg-white p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Private Privilege</p>
              <h3 className="mt-2 font-display text-3xl text-[#1F1B16]">
                {welcomeCoupon.description}
              </h3>
              <p className="mt-2 text-sm text-[#625A50]">
                Apply code{' '}
                <span className="font-mono font-medium text-[#1F1B16]">{welcomeCoupon.code}</span>{' '}
                at checkout on orders above {formatInr(welcomeCoupon.minOrderInr)}. Pair with
                zero-fee UPI Instant Pay for immediate dispatch confirmation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyCoupon(welcomeCoupon.code)}
                className="inline-flex items-center gap-2 border border-[#1F1B16]/25 px-5 py-3 text-xs font-mono font-medium text-[#1F1B16] hover:bg-[#F4EFE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedCode === welcomeCoupon.code ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#8F6D38]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{welcomeCoupon.code}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ route: 'shop', filter: 'offers' })}
                className="bg-[#1F1B16] px-6 py-3 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Shop Offers
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
