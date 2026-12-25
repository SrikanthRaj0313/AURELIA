import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '../types.ts';
import { formatInr } from '../utils/format.ts';
import { SafeImage } from './SafeImage.tsx';

interface ProductCardProps {
  product: Product;
  onOpen: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({ product, onOpen, onQuickAdd }: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    onQuickAdd(product);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const hasDiscount = product.mrpInr > product.finalPriceInr;

  return (
    <article
      onClick={() => onOpen(product.slug)}
      className="group flex h-full flex-col cursor-pointer transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE1D3]">
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          fallbackTitle={product.categoryName}
          objectPositionClass={product.imagePosition}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <button
          type="button"
          onClick={handleAdd}
          aria-label={`Add ${product.name} to bag`}
          className="absolute bottom-3 right-3 flex h-9 items-center gap-1.5 bg-[#FAF7F2]/95 px-3 text-xs font-medium text-[#1F1B16] shadow-sm transition-colors hover:bg-[#1F1B16] hover:text-[#FAF7F2] cursor-pointer"
        >
          {justAdded ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#8F6D38]" />
              <span>Added</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </>
          )}
        </button>
      </div>

      <div className="flex flex-1 flex-col pt-3.5">
        <p className="text-xs text-[#8A8074]">
          {product.categoryName}
          <span aria-hidden="true"> · </span>
          {product.plating}
        </p>
        <h3 className="mt-1 text-base font-medium text-[#1F1B16] group-hover:text-[#8F6D38] transition-colors leading-snug">
          {product.name}
        </h3>
        <div className="mt-auto pt-2 flex items-baseline gap-2.5 tabular-nums">
          <span className="text-[15px] font-semibold text-[#1F1B16]">
            {formatInr(product.finalPriceInr)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-[#8A8074] line-through">
              {formatInr(product.mrpInr)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
