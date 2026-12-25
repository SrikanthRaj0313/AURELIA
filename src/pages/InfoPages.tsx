import { Check, Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { SafeImage } from '../components/SafeImage.tsx';
import { HERO_IMAGE_URL } from '../catalog.ts';
import type { RouteState, StoreConfig } from '../types.ts';

interface InfoPageProps {
  route: RouteState;
  storeConfig: StoreConfig;
  onNavigate: (next: RouteState) => void;
}

export function InfoPages({ route, storeConfig, onNavigate }: InfoPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState('Order & UPI Payment Help');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentRef, setSentRef] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, topic, message }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not send message.');
        return;
      }
      setSentRef(data.referenceId);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (route.route === 'about') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Our Story</p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-normal text-[#1F1B16] leading-tight">
              Crafted between Jaipur workshops and our Hyderabad atelier
            </h1>
            <p className="mt-5 text-sm sm:text-base leading-relaxed text-[#4F473E]">
              AURELIA bridges heirloom Indian goldsmith traditions with clean contemporary wear.
              Each piece begins as a hand-sketched silhouette, cast in skin-safe brass or 316L
              surgical steel, and finished in multiple microns of anti-tarnish 18K or 22K gold.
            </p>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#4F473E]">
              From intimate bridal Kundan chokers to daily-wear emerald-cut solitaires, our promise
              is quiet luxury with transparent pricing, clear digital receipts, and seamless zero-fee
              UPI payments.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ route: 'shop', filter: 'all' })}
              className="mt-8 bg-[#1F1B16] px-6 py-3 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] cursor-pointer"
            >
              Explore the Collection
            </button>
          </div>
          <div className="lg:col-span-6">
            <SafeImage
              src={HERO_IMAGE_URL}
              alt="AURELIA gold-plated craftsmanship"
              className="h-64 sm:h-80 lg:h-[420px] w-full object-cover bg-[#EAE1D3]"
            />
          </div>
        </div>
      </div>
    );
  }

  if (route.route === 'contact') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs tracking-[0.2em] text-[#8F6D38]">Client Care</p>
            <h1 className="mt-2 font-display text-4xl text-[#1F1B16]">Speak with our Concierge</h1>
            <p className="mt-4 text-sm leading-relaxed text-[#625A50]">
              Reach us for bridal styling consultations, sizing advice, custom gift notes, or UPI
              payment reconciliation.
            </p>
            <div className="mt-8 space-y-4 text-sm text-[#4F473E]">
              <p className="flex items-start gap-3">
                <MapPin className="h-4 w-4 mt-0.5 text-[#8F6D38] shrink-0" />
                <span>{storeConfig.atelierAddress}</span>
              </p>
              <p className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-[#8F6D38] shrink-0" />
                <span className="tabular-nums">{storeConfig.supportPhone}</span>
              </p>
              <p className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-[#8F6D38] shrink-0" />
                <span>{storeConfig.supportEmail}</span>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 border border-[#1F1B16]/10 bg-white p-6 sm:p-8">
            {sentRef ? (
              <div className="py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center bg-[#F4EFE6] text-[#8F6D38]">
                  <Check className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-3xl text-[#1F1B16]">Message received</h2>
                <p className="mt-2 text-sm text-[#625A50]">
                  Our concierge will respond within 4 business hours. Reference:{' '}
                  <span className="font-mono font-medium text-[#1F1B16]">{sentRef}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setSentRef(null)}
                  className="mt-6 border border-[#1F1B16]/20 px-5 py-2.5 text-xs text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                >
                  Send another inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs text-[#625A50]">
                    Full Name
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs text-[#625A50]">
                    Email Address
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs text-[#625A50]">
                    Phone (Optional)
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs text-[#625A50]">
                    Topic
                    <select
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    >
                      <option>Order &amp; UPI Payment Help</option>
                      <option>Bridal Styling Consultation</option>
                      <option>Exchange or Return</option>
                      <option>Care &amp; Re-Plating</option>
                    </select>
                  </label>
                </div>
                <label className="block text-xs text-[#625A50]">
                  Message
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                  />
                </label>
                {error && <p className="text-xs text-[#9B3B2E]">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#1F1B16] px-6 py-3 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const contentMap: Record<string, { kicker: string; title: string; items: Array<{ h: string; p: string }> }> = {
    faq: {
      kicker: 'Help Center',
      title: 'Frequently Asked Questions',
      items: [
        {
          h: 'How does UPI Instant Pay work?',
          p: 'At checkout, choose UPI Instant Pay to scan a dynamic NPCI QR code with Google Pay, PhonePe, Paytm, or BHIM, send a Collect request to your UPI ID, or launch your mobile UPI app directly with zero convenience fee.',
        },
        {
          h: 'Is the gold plating waterproof and anti-tarnish?',
          p: 'Our 18K and 22K micron-plated pieces carry a protective e-coat lacquer to resist daily humidity and perspiration. We recommend avoiding direct perfume spray and storing inside the velvet pouch.',
        },
        {
          h: 'How quickly will I receive my order?',
          p: 'Confirmed orders dispatch within 24–48 business hours from our Hyderabad atelier via insured express courier. Delivery across Indian metros typically takes 3–5 business days.',
        },
      ],
    },
    shipping: {
      kicker: 'Client Care',
      title: 'Shipping Policy',
      items: [
        {
          h: 'Insured Pan-India Delivery',
          p: 'Orders above ₹5,000 qualify for complimentary insured shipping. Orders below ₹5,000 carry a flat ₹250 shipping charge calculated transparently before payment.',
        },
        {
          h: 'Dispatch & Tracking',
          p: 'Once your UPI or COD payment is confirmed, your order receives an invoice number (AUR-YYYY-XXXX) which you can look up anytime on our Track Order page.',
        },
      ],
    },
    returns: {
      kicker: 'Client Care',
      title: 'Returns & Refunds',
      items: [
        {
          h: '7-Day Exchange Window',
          p: 'Unworn pieces in their original velvet keepsake box and tags may be exchanged within 7 days of delivery.',
        },
        {
          h: 'UPI Refunds',
          p: 'Approved refunds for UPI-paid orders are processed directly back to the originating UPI handle within 3–5 business days.',
        },
      ],
    },
    privacy: {
      kicker: 'Legal',
      title: 'Privacy Policy',
      items: [
        {
          h: 'Data Protection',
          p: 'We collect only the shipping contact details required to fulfil your jewellery order and generate your receipt. AURELIA never stores UPI PINs or card CVV numbers.',
        },
      ],
    },
    terms: {
      kicker: 'Legal',
      title: 'Terms of Sale',
      items: [
        {
          h: 'Pricing & Taxes',
          p: 'All prices are listed in Indian Rupees (₹). Any applicable shipping, COD handling, or taxes are itemized transparently at checkout before you pay.',
        },
      ],
    },
  };

  const doc = contentMap[route.route] || contentMap.faq;

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs tracking-[0.2em] text-[#8F6D38]">{doc.kicker}</p>
      <h1 className="mt-2 font-display text-4xl text-[#1F1B16]">{doc.title}</h1>
      <div className="mt-8 divide-y divide-[#1F1B16]/10 border-t border-b border-[#1F1B16]/10">
        {doc.items.map((item) => (
          <div key={item.h} className="py-6">
            <h2 className="font-display text-2xl text-[#1F1B16]">{item.h}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4F473E]">{item.p}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
