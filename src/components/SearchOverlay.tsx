import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product, RouteState } from '../types.ts';
import { formatInr } from '../utils/format.ts';
import { SafeImage } from './SafeImage.tsx';

interface SearchOverlayProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onNavigate: (next: RouteState) => void;
}

export function SearchOverlay({ isOpen, products, onClose, onNavigate }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.plating.toLowerCase().includes(q) ||
          p.stone.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col">
      <div
        className="absolute inset-0 bg-[#1F1B16]/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full bg-[#FAF7F2] border-b border-[#1F1B16]/10 shadow-xl">
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
          <div className="flex items-center gap-3 border-b border-[#1F1B16]/25 pb-3">
            <Search className="h-5 w-5 text-[#8F6D38] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  onClose();
                  onNavigate({ route: 'shop', query: query.trim() });
                }
              }}
              placeholder="Search Kundan chokers, chandbalis, solitaire rings, 22K kadas..."
              className="w-full bg-transparent text-base sm:text-lg text-[#1F1B16] placeholder:text-[#8A8074] focus:outline-none"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="p-2 text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-[#8A8074] mb-4">
              <span>{query.trim() ? `Showing ${matches.length} matching pieces` : 'Signature Highlights'}</span>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate({ route: 'shop', query: query.trim() });
                  }}
                  className="inline-flex items-center gap-1 text-[#1F1B16] hover:text-[#8F6D38] cursor-pointer"
                >
                  <span>View all results</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {matches.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#625A50]">
                No pieces matched “{query}”. Try searching for earrings, bridal, or solitaire.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {matches.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate({ route: 'product', slug: product.slug });
                    }}
                    className="flex items-center gap-4 p-2 text-left hover:bg-[#F4EFE6] transition-colors cursor-pointer"
                  >
                    <SafeImage
                      src={product.imageUrl}
                      alt={product.name}
                      objectPositionClass={product.imagePosition}
                      className="h-16 w-20 object-cover bg-[#EAE1D3] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-[#8A8074]">
                        {product.categoryName} · {product.plating}
                      </p>
                      <p className="text-sm font-medium text-[#1F1B16] truncate">{product.name}</p>
                      <p className="text-sm font-semibold tabular-nums text-[#1F1B16] mt-0.5">
                        {formatInr(product.finalPriceInr)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
