import { ImagePlus, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Category, Product } from '../types.ts';
import { formatInr } from '../utils/format.ts';
import { SafeImage } from './SafeImage.tsx';

interface AdminCatalogManagerProps {
  token: string;
  mode?: 'collections' | 'products';
  onCatalogUpdated: (next: { categories: Category[]; products: Product[] }) => void;
}

export interface ImageUploadFieldProps {
  label: string;
  value: string;
  token: string;
  onChange: (nextUrl: string) => void;
  onError: (msg: string) => void;
}

export function ImageUploadField({ label, value, token, onChange, onError }: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onError('Please choose a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onError('Image must be smaller than 5 MB.');
      return;
    }
    onError('');
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/admin/uploads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onError(data.error || 'Image upload failed.');
        return;
      }
      onChange(data.imageUrl);
    } catch {
      onError('Could not upload image. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <p className="text-xs text-[#625A50]">{label}</p>
      <div className="flex flex-col sm:flex-row gap-4 items-start">
        <div className="h-24 w-32 bg-[#EAE1D3] overflow-hidden shrink-0 border border-[#1F1B16]/10 flex items-center justify-center">
          {value ? (
            <SafeImage src={value} alt="Preview" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6 text-[#8A8074]" />
          )}
        </div>
        <div className="flex-1 w-full space-y-2">
          <label className="inline-flex items-center gap-2 border border-[#1F1B16] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] transition-colors cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Uploading photo...' : 'Upload Image from Device'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              disabled={uploading}
              className="sr-only"
            />
          </label>
          <p className="text-[11px] text-[#8A8074]">JPG, PNG, or WebP up to 5 MB — or paste an image URL:</p>
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... or upload above"
            className="w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

export function AdminCatalogManager({ token, mode, onCatalogUpdated }: AdminCatalogManagerProps) {
  const [internalSection, setInternalSection] = useState<'collections' | 'products'>(
    mode || 'collections'
  );
  const section = mode || internalSection;
  const setSection = setInternalSection;
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  // Collection form state
  const [showCatForm, setShowCatForm] = useState(false);
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImage, setCatImage] = useState('');
  const [catActive, setCatActive] = useState(true);
  const [savingCat, setSavingCat] = useState(false);

  // Product form state
  const [showProdForm, setShowProdForm] = useState(false);
  const [editingProdId, setEditingProdId] = useState<number | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    categorySlug: '',
    plating: '22K Gold Plated',
    baseMetal: 'Artisan Brass',
    stone: 'AAA Cubic Zirconia',
    weightGrams: 12,
    mrpInr: 3500,
    finalPriceInr: 2950,
    stock: 10,
    description: '',
    imageUrl: '',
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    isOffer: false,
  });
  const [savingProd, setSavingProd] = useState(false);

  const pushToStorefront = (nextCats: Category[], nextProds: Product[]) => {
    setCategories(nextCats);
    setProducts(nextProds);
    onCatalogUpdated({
      categories: nextCats.filter((c) => c.isActive),
      products: nextProds,
    });
  };

  useEffect(() => {
    fetch('/api/admin/catalog', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        setCategories(data.categories || []);
        setProducts(data.products || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const openNewCategory = () => {
    setEditingCatId(null);
    setCatName('');
    setCatDesc('');
    setCatImage('');
    setCatActive(true);
    setShowCatForm(true);
    setFeedback(null);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatDesc(cat.description);
    setCatImage(cat.imageUrl);
    setCatActive(cat.isActive);
    setShowCatForm(true);
    setFeedback(null);
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!catImage.trim()) {
      setFeedback({ text: 'Please upload a cover image for the collection.', isError: true });
      return;
    }
    setSavingCat(true);
    try {
      const url = editingCatId
        ? `/api/admin/categories/${editingCatId}`
        : '/api/admin/categories';
      const resp = await fetch(url, {
        method: editingCatId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: catName,
          description: catDesc,
          imageUrl: catImage,
          isActive: catActive,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setFeedback({ text: data.error || 'Could not save collection.', isError: true });
        return;
      }
      pushToStorefront(data.categories, products);
      setShowCatForm(false);
      setFeedback({
        text: editingCatId
          ? 'Collection updated and live on the storefront.'
          : 'New collection created with your uploaded image and live on the storefront.',
        isError: false,
      });
    } catch {
      setFeedback({ text: 'Network error saving collection.', isError: true });
    } finally {
      setSavingCat(false);
    }
  };

  const toggleCategoryActive = async (cat: Category) => {
    const resp = await fetch(`/api/admin/categories/${cat.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    const data = await resp.json();
    if (resp.ok) {
      pushToStorefront(data.categories, products);
    }
  };

  const deleteCategory = async (cat: Category) => {
    const resp = await fetch(`/api/admin/categories/${cat.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      pushToStorefront(data.categories, products);
      setFeedback({ text: `Removed collection “${cat.name}”.`, isError: false });
    }
  };

  const openNewProduct = () => {
    setEditingProdId(null);
    setProdForm({
      name: '',
      categorySlug: categories[0]?.slug || '',
      plating: '22K Gold Plated',
      baseMetal: 'Artisan Brass',
      stone: 'AAA Cubic Zirconia',
      weightGrams: 12,
      mrpInr: 3500,
      finalPriceInr: 2950,
      stock: 10,
      description: '',
      imageUrl: '',
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isOffer: false,
    });
    setShowProdForm(true);
    setFeedback(null);
  };

  const openEditProduct = (p: Product) => {
    setEditingProdId(p.id);
    setProdForm({
      name: p.name,
      categorySlug: p.categorySlug,
      plating: p.plating,
      baseMetal: p.baseMetal,
      stone: p.stone,
      weightGrams: p.weightGrams,
      mrpInr: p.mrpInr,
      finalPriceInr: p.finalPriceInr,
      stock: p.stock,
      description: p.description,
      imageUrl: p.imageUrl,
      isFeatured: p.isFeatured,
      isNewArrival: p.isNewArrival,
      isBestSeller: p.isBestSeller,
      isOffer: p.isOffer,
    });
    setShowProdForm(true);
    setFeedback(null);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!prodForm.imageUrl.trim()) {
      setFeedback({ text: 'Please upload a product photo before saving.', isError: true });
      return;
    }
    setSavingProd(true);
    try {
      const url = editingProdId
        ? `/api/admin/products/${editingProdId}`
        : '/api/admin/products';
      const resp = await fetch(url, {
        method: editingProdId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(prodForm),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setFeedback({ text: data.error || 'Could not save product.', isError: true });
        return;
      }
      pushToStorefront(categories, data.products);
      setShowProdForm(false);
      setFeedback({
        text: editingProdId
          ? 'Product updated and live on the storefront.'
          : 'New jewellery design published to the storefront.',
        isError: false,
      });
    } catch {
      setFeedback({ text: 'Network error saving product.', isError: true });
    } finally {
      setSavingProd(false);
    }
  };

  const deleteProduct = async (p: Product) => {
    const resp = await fetch(`/api/admin/products/${p.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      pushToStorefront(categories, data.products);
      setFeedback({ text: `Removed “${p.name}”.`, isError: false });
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-[#625A50]">Loading catalog...</div>;
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {mode ? (
          <h2 className="font-display text-2xl text-[#1F1B16]">
            {mode === 'collections'
              ? `Collections (${categories.length})`
              : `Products & Designs (${products.length})`}
          </h2>
        ) : (
          <div className="inline-flex bg-[#F4EFE6] p-1">
            <button
              type="button"
              onClick={() => {
                setSection('collections');
                setShowProdForm(false);
              }}
              className={`px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                section === 'collections'
                  ? 'bg-white text-[#1F1B16] shadow-xs'
                  : 'text-[#625A50] hover:text-[#1F1B16]'
              }`}
            >
              Collections ({categories.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('products');
                setShowCatForm(false);
              }}
              className={`px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                section === 'products'
                  ? 'bg-white text-[#1F1B16] shadow-xs'
                  : 'text-[#625A50] hover:text-[#1F1B16]'
              }`}
            >
              Products &amp; Designs ({products.length})
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={section === 'collections' ? openNewCategory : openNewProduct}
          className="inline-flex items-center gap-2 bg-[#1F1B16] px-5 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{section === 'collections' ? 'Add New Collection' : 'Add New Product'}</span>
        </button>
      </div>

      {feedback && (
        <p
          className={`border px-4 py-3 text-xs ${
            feedback.isError
              ? 'border-[#9B3B2E]/25 bg-[#FBF2F0] text-[#7A291F]'
              : 'border-[#B08A4E]/40 bg-[#F4EFE6] text-[#1F1B16]'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Collection Editor Form */}
      {section === 'collections' && showCatForm && (
        <form onSubmit={saveCategory} className="border border-[#1F1B16]/15 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#1F1B16]/10 pb-3">
            <h2 className="font-display text-2xl text-[#1F1B16]">
              {editingCatId ? 'Edit Collection' : 'Add New Collection'}
            </h2>
            <button
              type="button"
              onClick={() => setShowCatForm(false)}
              className="p-1 text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs text-[#625A50]">
              Collection Name *
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Temple Collection, Festive Anklets"
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-xs text-[#1F1B16] cursor-pointer">
              <input
                type="checkbox"
                checked={catActive}
                onChange={(e) => setCatActive(e.target.checked)}
                className="h-4 w-4 accent-[#1F1B16]"
              />
              <span>Visible on Storefront</span>
            </label>
          </div>
          <label className="block text-xs text-[#625A50]">
            Short Description
            <input
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Handcrafted heirloom silhouettes for weddings and celebrations."
              className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
            />
          </label>
          <ImageUploadField
            label="Collection Cover Image *"
            value={catImage}
            token={token}
            onChange={setCatImage}
            onError={(msg) => setFeedback(msg ? { text: msg, isError: true } : null)}
          />
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowCatForm(false)}
              className="px-4 py-2 text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCat}
              className="bg-[#1F1B16] px-6 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-60 cursor-pointer"
            >
              {savingCat ? 'Saving...' : editingCatId ? 'Save Changes' : 'Publish Collection'}
            </button>
          </div>
        </form>
      )}

      {/* Collections Grid */}
      {section === 'collections' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categorySlug === cat.slug).length;
            return (
              <div
                key={cat.id}
                className="flex flex-col border border-[#1F1B16]/10 bg-white overflow-hidden"
              >
                <div className="aspect-[4/3] w-full bg-[#EAE1D3] overflow-hidden">
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    fallbackTitle={cat.name}
                    className={`h-full w-full object-cover ${cat.isActive ? '' : 'opacity-50 grayscale'}`}
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-2xl text-[#1F1B16]">{cat.name}</h3>
                    <span className="text-xs text-[#8A8074] tabular-nums">
                      {count} piece{count === 1 ? '' : 's'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#625A50] line-clamp-2 flex-1">
                    {cat.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-[#1F1B16]/10 pt-3">
                    <button
                      type="button"
                      onClick={() => toggleCategoryActive(cat)}
                      className="text-xs text-[#8F6D38] hover:underline cursor-pointer"
                    >
                      {cat.isActive ? 'Visible · Hide' : 'Hidden · Show'}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditCategory(cat)}
                        aria-label={`Edit ${cat.name}`}
                        className="inline-flex items-center gap-1 border border-[#1F1B16]/20 px-2.5 py-1 text-[11px] text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCategory(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="p-1.5 text-[#8A8074] hover:text-[#9B3B2E] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Editor Form */}
      {section === 'products' && showProdForm && (
        <form onSubmit={saveProduct} className="border border-[#1F1B16]/15 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#1F1B16]/10 pb-3">
            <h2 className="font-display text-2xl text-[#1F1B16]">
              {editingProdId ? 'Edit Product' : 'Add New Product'}
            </h2>
            <button
              type="button"
              onClick={() => setShowProdForm(false)}
              className="p-1 text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="block text-xs text-[#625A50] sm:col-span-2">
              Design Name *
              <input
                required
                value={prodForm.name}
                onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                placeholder="e.g. Lakshmi Temple Haram Necklace"
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              Collection *
              <select
                required
                value={prodForm.categorySlug}
                onChange={(e) => setProdForm({ ...prodForm, categorySlug: e.target.value })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-[#625A50]">
              Selling Price (₹) *
              <input
                type="number"
                required
                min={1}
                value={prodForm.finalPriceInr}
                onChange={(e) =>
                  setProdForm({ ...prodForm, finalPriceInr: Number(e.target.value) })
                }
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              MRP (₹)
              <input
                type="number"
                min={1}
                value={prodForm.mrpInr}
                onChange={(e) => setProdForm({ ...prodForm, mrpInr: Number(e.target.value) })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              Stock Quantity
              <input
                type="number"
                min={0}
                value={prodForm.stock}
                onChange={(e) => setProdForm({ ...prodForm, stock: Number(e.target.value) })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              Gold Finish / Plating
              <input
                value={prodForm.plating}
                onChange={(e) => setProdForm({ ...prodForm, plating: e.target.value })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              Stone Details
              <input
                value={prodForm.stone}
                onChange={(e) => setProdForm({ ...prodForm, stone: e.target.value })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              Weight (grams)
              <input
                type="number"
                step="0.1"
                min={0.5}
                value={prodForm.weightGrams}
                onChange={(e) => setProdForm({ ...prodForm, weightGrams: Number(e.target.value) })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
          </div>
          <label className="block text-xs text-[#625A50]">
            Description
            <textarea
              rows={2}
              value={prodForm.description}
              onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
              className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
            />
          </label>
          <ImageUploadField
            label="Product Photo *"
            value={prodForm.imageUrl}
            token={token}
            onChange={(url) => setProdForm({ ...prodForm, imageUrl: url })}
            onError={(msg) => setFeedback(msg ? { text: msg, isError: true } : null)}
          />
          <div className="flex flex-wrap gap-6 text-xs text-[#1F1B16]">
            {[
              { key: 'isFeatured' as const, label: 'Show on Homepage' },
              { key: 'isNewArrival' as const, label: 'New Arrival' },
              { key: 'isBestSeller' as const, label: 'Best Seller' },
              { key: 'isOffer' as const, label: 'Private Offer' },
            ].map((flag) => (
              <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodForm[flag.key]}
                  onChange={(e) => setProdForm({ ...prodForm, [flag.key]: e.target.checked })}
                  className="h-4 w-4 accent-[#1F1B16]"
                />
                <span>{flag.label}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowProdForm(false)}
              className="px-4 py-2 text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProd}
              className="bg-[#1F1B16] px-6 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-60 cursor-pointer"
            >
              {savingProd ? 'Saving...' : editingProdId ? 'Save Changes' : 'Publish Product'}
            </button>
          </div>
        </form>
      )}

      {/* Products Table */}
      {section === 'products' && (
        <div className="overflow-x-auto border border-[#1F1B16]/10 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1F1B16]/10 bg-[#F4EFE6] text-xs text-[#625A50]">
                <th className="px-4 py-3 font-medium">Piece</th>
                <th className="px-4 py-3 font-medium">Collection</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Stock</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F1B16]/8">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <SafeImage
                        src={p.imageUrl}
                        alt={p.name}
                        className="h-12 w-14 object-cover bg-[#EAE1D3] shrink-0"
                      />
                      <div>
                        <p className="font-medium text-[#1F1B16]">{p.name}</p>
                        <p className="text-[11px] text-[#8A8074]">
                          {p.plating} · <span className="font-mono">{p.sku}</span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4F473E]">{p.categoryName}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-[#1F1B16]">
                    {formatInr(p.finalPriceInr)}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#4F473E]">{p.stock}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="inline-flex items-center gap-1 border border-[#1F1B16]/20 px-2.5 py-1 text-[11px] text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(p)}
                        aria-label={`Delete ${p.name}`}
                        className="p-1.5 text-[#8A8074] hover:text-[#9B3B2E] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
