import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { Banner, RouteState } from '../types.ts';

interface HeaderProps {
  cartCount: number;
  currentRoute: RouteState;
  announcementBanner?: Banner | null;
  onNavigate: (next: RouteState) => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: Array<{ label: string; target: RouteState }> = [
  { label: 'Shop All', target: { route: 'shop', filter: 'all' } },
  { label: 'New Arrivals', target: { route: 'shop', filter: 'new' } },
  { label: 'Bridal Sets', target: { route: 'shop', category: 'jewellery-sets' } },
  { label: 'Craftsmanship', target: { route: 'about' } },
  { label: 'Track Order', target: { route: 'orders' } },
];

export function Header({
  cartCount,
  currentRoute,
  announcementBanner,
  onNavigate,
  onOpenSearch,
  onOpenCart,
}: HeaderProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigate = (target: RouteState) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  const showAnnouncement = !bannerDismissed && announcementBanner !== null;

  return (
    <>
      {showAnnouncement && (
        <div className="relative bg-[#1F1B16] text-[#F4EFE6] text-[11px] sm:text-xs px-9 py-2 text-center leading-snug">
          <button
            type="button"
            onClick={() => navigate({ route: 'shop', filter: 'offers' })}
            className="hover:underline cursor-pointer max-w-full"
          >
            {announcementBanner ? (
              <>
                {announcementBanner.title}
                {announcementBanner.couponCode && (
                  <>
                    {' '}
                    · Use code{' '}
                    <span className="font-mono text-[#E8D8BE]">
                      {announcementBanner.couponCode}
                    </span>
                  </>
                )}
              </>
            ) : (
              <>
                Complimentary insured delivery above ₹5,000 · Use code{' '}
                <span className="font-mono text-[#E8D8BE]">AURELIA10</span> · Instant zero-fee
                UPI checkout
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#DDD1BE] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 w-full border-b border-[#1F1B16]/10 bg-[#FAF7F2]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl 2xl:max-w-[1440px] items-center justify-between gap-3 sm:gap-6 lg:gap-8 px-3 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden -ml-2 p-2 text-[#1F1B16] hover:text-[#8F6D38] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ route: 'home' })}
              className="font-display text-xl sm:text-2xl font-medium tracking-[0.18em] sm:tracking-[0.22em] text-[#1F1B16] whitespace-nowrap shrink-0 cursor-pointer"
            >
              AURELIA
            </button>
          </div>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-7 text-[13px] lg:text-sm text-[#625A50]">
            {NAV_ITEMS.map((item) => {
              const active =
                (item.target.route === 'about' && currentRoute.route === 'about') ||
                (item.target.route === 'orders' && currentRoute.route === 'orders') ||
                (item.target.route === 'shop' &&
                  currentRoute.route === 'shop' &&
                  (item.target.category
                    ? currentRoute.category === item.target.category
                    : currentRoute.filter === item.target.filter && !currentRoute.category));

              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => navigate(item.target)}
                  className={`relative whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:bg-[#B08A4E] after:transition-transform after:origin-left ${
                    active
                      ? 'text-[#1F1B16] after:scale-x-100'
                      : 'hover:text-[#1F1B16] after:scale-x-0 hover:after:scale-x-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Search + primary Bag action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search jewellery"
              className="flex h-10 w-10 items-center justify-center text-[#1F1B16] hover:text-[#8F6D38] transition-colors cursor-pointer"
            >
              <Search className="h-[18px] w-[18px] stroke-[1.6]" />
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping bag with ${cartCount} items`}
              className="flex h-9 sm:h-10 items-center gap-1.5 sm:gap-2 bg-[#1F1B16] px-3 sm:px-4 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 stroke-[1.8]" />
              <span>Bag</span>
              <span className="font-mono tabular-nums text-[#E8D8BE]">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile slide-over menu */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-[#1F1B16]/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-80 max-w-[85vw] flex-col bg-[#FAF7F2] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1F1B16]/10 pb-4">
              <span className="font-display text-2xl tracking-[0.22em] text-[#1F1B16]">AURELIA</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="-mr-2 p-2 text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-6 flex flex-col">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => navigate(item.target)}
                  className="border-b border-[#1F1B16]/8 py-3.5 text-left text-base text-[#1F1B16] hover:text-[#8F6D38] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigate({ route: 'contact' })}
                className="border-b border-[#1F1B16]/8 py-3.5 text-left text-base text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
              >
                Contact Concierge
              </button>
              <button
                type="button"
                onClick={() => navigate({ route: 'admin' })}
                className="py-3.5 text-left text-sm text-[#8F6D38] hover:text-[#1F1B16] cursor-pointer"
              >
                Admin Portal
              </button>
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}
