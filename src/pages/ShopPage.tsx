import { SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ProductCard } from '../components/ProductCard.tsx';
import type { Category, Product, RouteState } from '../types.ts';

interface ShopPageProps {
  categories: Category[];
  products: Product[];
  route: RouteState;
  onNavigate: (next: RouteState) => void;
  onQuickAdd: (product: Product) => void;
}

export function ShopPage({
  categories,
  products,
  route,
  onNavigate,
  onQuickAdd,
}: ShopPageProps) {
  const [sort, setSort] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>('featured');
  const [purity, setPurity] = useState<'all' | '18k' | '22k'>('all');

  const activeCategory = route.category || 'all';
  const activeFilter = route.filter || 'all';
  const activeQuery = (route.query || '').trim().toLowerCase();

  const filtered = useMemo(() => {
    let list = [...products];
    if (activeCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === activeCategory);
    }
    if (activeFilter === 'new') list = list.filter((p) => p.isNewArrival);
    if (activeFilter === 'bestsellers') list = list.filter((p) => p.isBestSeller);
    if (activeFilter === 'offers') list = list.filter((p) => p.isOffer);
    if (purity !== 'all') {
      list = list.filter((p) => p.plating.toLowerCase().includes(purity));
    }
    if (activeQuery) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(activeQuery) ||
          p.description.toLowerCase().includes(activeQuery) ||
          p.categoryName.toLowerCase().includes(activeQuery) ||
          p.stone.toLowerCase().includes(activeQuery)
      );
    }
    if (sort === 'price-asc') list.sort((a, b) => a.finalPriceInr - b.finalPriceInr);
    else if (sort === 'price-desc') list.sort((a, b) => b.finalPriceInr - a.finalPriceInr);
    else if (sort === 'newest') list.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
    return list;
  }, [products, activeCategory, activeFilter, purity, activeQuery, sort]);

  const title = useMemo(() => {
    if (activeQuery) return `Search: “${route.query}”`;
    if (activeCategory !== 'all') {
      return categories.find((c) => c.slug === activeCategory)?.name || 'Collection';
    }
    if (activeFilter === 'new') return 'New Arrivals';
    if (activeFilter === 'bestsellers') return 'Best Sellers';
    if (activeFilter === 'offers') return 'Private Offers';
    return 'All Jewellery';
  }, [activeCategory, activeFilter, activeQuery, categories, route.query]);

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-10 sm:py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-[#1F1B16]/10 pb-6">
        <p className="text-xs tracking-[0.2em] text-[#8F6D38]">AURELIA Catalog</p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="font-display text-3xl sm:text-5xl font-normal text-[#1F1B16]">{title}</h1>
          <p className="text-sm text-[#625A50] tabular-nums">
            {filtered.length} design{filtered.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <div className="mt-6 flex flex-col gap-4 border-b border-[#1F1B16]/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-nowrap overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible items-center gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate({ route: 'shop', filter: 'all' })}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === 'all' && activeFilter === 'all' && !activeQuery
                ? 'bg-[#1F1B16] text-[#FAF7F2]'
                : 'bg-[#F4EFE6] text-[#4F473E] hover:text-[#1F1B16]'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate({ route: 'shop', category: cat.slug })}
              className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCategory === cat.slug
                  ? 'bg-[#1F1B16] text-[#FAF7F2]'
                  : 'bg-[#F4EFE6] text-[#4F473E] hover:text-[#1F1B16]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex items-center gap-1 bg-[#F4EFE6] p-1">
            {(['all', '18k', '22k'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setPurity(tier)}
                className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  purity === tier
                    ? 'bg-white text-[#1F1B16] shadow-xs'
                    : 'text-[#625A50] hover:text-[#1F1B16]'
                }`}
              >
                {tier === 'all' ? 'All Gold' : `${tier.toUpperCase()} Plated`}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#625A50]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#8F6D38]" />
            <span className="sr-only">Sort products</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="border border-[#1F1B16]/15 bg-white px-3 py-2 text-xs text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </label>
        </div>
      </div>

      {activeQuery && (
        <div className="mt-4 flex items-center gap-2 text-xs text-[#625A50]">
          <span>Filtering by search query “{route.query}”</span>
          <button
            type="button"
            onClick={() => onNavigate({ route: 'shop', filter: 'all' })}
            className="inline-flex items-center gap-1 text-[#1F1B16] underline hover:text-[#8F6D38] cursor-pointer"
          >
            <X className="h-3 w-3" />
            Clear search
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-display text-3xl text-[#1F1B16]">No pieces match those filters</p>
          <p className="mt-2 text-sm text-[#625A50]">
            Reset your filters to explore our full gold-plated jewellery collection.
          </p>
          <button
            type="button"
            onClick={() => {
              setPurity('all');
              setSort('featured');
              onNavigate({ route: 'shop', filter: 'all' });
            }}
            className="mt-6 bg-[#1F1B16] px-6 py-3 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] cursor-pointer"
          >
            Show All Designs
          </button>
        </div>
      ) : (
        <div className="mt-8 sm:mt-10 grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 lg:gap-x-7">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpen={(slug) => onNavigate({ route: 'product', slug })}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      )}
    </div>
  );
}
