import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { RouteState, StoreConfig } from '../types.ts';

interface FooterProps {
  storeConfig: StoreConfig;
  onNavigate: (next: RouteState) => void;
}

export function Footer({ storeConfig, onNavigate }: FooterProps) {
  const whatsappUrl = `https://wa.me/${storeConfig.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
    'Hello AURELIA Concierge, I would like assistance with a jewellery piece.'
  )}`;

  return (
    <footer className="border-t border-[#1F1B16]/10 bg-[#F4EFE6] text-[#1F1B16]">
      <div className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-12 sm:py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display text-2xl tracking-[0.22em] text-[#1F1B16]">AURELIA</p>
            <p className="mt-4 text-sm leading-relaxed text-[#625A50] max-w-xs">
              Contemporary Indian gold-plated jewellery crafted with anti-tarnish 18K and 22K gold
              plating, sparkling cubic zirconia, and Kundan-style designs.
            </p>
            <div className="mt-5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm text-[#1F1B16] border-b border-[#B08A4E] pb-0.5 hover:text-[#8F6D38] transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-[#8F6D38]" />
                <span>WhatsApp Concierge</span>
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[#1F1B16] font-sans">
              Collections
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#625A50]">
              {[
                { label: 'Earrings', target: { route: 'shop' as const, category: 'earrings' } },
                { label: 'Rings', target: { route: 'shop' as const, category: 'rings' } },
                { label: 'Necklaces', target: { route: 'shop' as const, category: 'necklaces' } },
                { label: 'Bangles & Kadas', target: { route: 'shop' as const, category: 'bangles' } },
                { label: 'Bridal Jewellery Sets', target: { route: 'shop' as const, category: 'jewellery-sets' } },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.target)}
                    className="hover:text-[#1F1B16] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[#1F1B16] font-sans">
              Client Care
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#625A50]">
              {[
                { label: 'About AURELIA', target: { route: 'about' as const } },
                { label: 'Track Order & Receipt', target: { route: 'orders' as const } },
                { label: 'Contact Us', target: { route: 'contact' as const } },
                { label: 'FAQ', target: { route: 'faq' as const } },
                { label: 'Shipping Policy', target: { route: 'shipping' as const } },
                { label: 'Returns & Refunds', target: { route: 'returns' as const } },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.target)}
                    className="hover:text-[#1F1B16] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[#1F1B16] font-sans">
              Atelier & Payments
            </h3>
            <div className="mt-4 space-y-3 text-sm text-[#625A50]">
              <p className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-[#8F6D38]" />
                <span>{storeConfig.atelierAddress}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#8F6D38]" />
                <span className="tabular-nums">{storeConfig.supportPhone}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#8F6D38]" />
                <span>{storeConfig.supportEmail}</span>
              </p>
              <div className="pt-2 border-t border-[#1F1B16]/10 text-xs text-[#4F473E]">
                Accepted:{' '}
                {[
                  storeConfig.upiEnabled ? 'UPI (GPay · PhonePe · Paytm · BHIM)' : null,
                  storeConfig.cardsEnabled ? 'Cards' : null,
                  storeConfig.codEnabled ? 'Cash on Delivery' : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Update payment modes in Admin Portal'}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-[#1F1B16]/10 pt-6 text-xs text-[#625A50] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} AURELIA Gold-Plated Jewellery. All prices in Indian Rupees (₹).
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate({ route: 'privacy' })}
              className="hover:text-[#1F1B16] cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ route: 'terms' })}
              className="hover:text-[#1F1B16] cursor-pointer"
            >
              Terms of Sale
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ route: 'admin' })}
              className="hover:text-[#1F1B16] cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
