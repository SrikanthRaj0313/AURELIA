import { useCallback, useEffect, useMemo, useState } from 'react';
import { CartDrawer } from './components/CartDrawer.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { SearchOverlay } from './components/SearchOverlay.tsx';
import { ACTIVE_COUPONS, CATEGORIES, PRODUCTS } from './catalog.ts';
import { AdminPage } from './pages/AdminPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { InfoPages } from './pages/InfoPages.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { ShopPage } from './pages/ShopPage.tsx';
import type {
  Banner,
  CartItem,
  Category,
  Coupon,
  OrderRecord,
  PaymentMethod,
  Product,
  RouteState,
  StoreConfig,
} from './types.ts';

const CART_KEY = 'aurelia_cart_v1';
const ORDERS_KEY = 'aurelia_orders_v1';

const DEFAULT_CONFIG: StoreConfig = {
  brandName: 'AURELIA',
  tagline: 'Jaipur & Mumbai Atelier',
  currency: 'INR',
  freeShippingThreshold: 5000,
  shippingChargeInr: 250,
  gstEnabled: false,
  gstPercent: 0,
  whatsappNumber: '919640477637',
  supportEmail: 'concierge@aureliajewels.in',
  supportPhone: '+91 22 4092 8100',
  atelierAddress: '8-2-334/17, Banjara Hills Road No. 3, Hyderabad, Telangana',
  upiEnabled: true,
  upiMerchantVpa: 'aurelia.jewels@icici',
  upiMerchantName: 'AURELIA Jewels',
  codEnabled: true,
  codFeeInr: 50,
  codFreeThresholdInr: 10000,
  cardsEnabled: false,
  razorpayConfigured: false,
  upiMode: 'direct-vpa',
  courierPartners: [
    { id: 'flipkart', name: 'Flipkart', trackingUrlTemplate: 'https://ekartlogistics.com/track/{tracking}', isEnabled: true },
    { id: 'amazon', name: 'Amazon', trackingUrlTemplate: 'https://track.amazon.in/tracking/{tracking}', isEnabled: true },
    { id: 'delhivery', name: 'Delhivery', trackingUrlTemplate: 'https://www.delhivery.com/track/package/{tracking}', isEnabled: true },
    { id: 'valmo', name: 'Valmo', trackingUrlTemplate: 'https://www.valmo.in/track?awb={tracking}', isEnabled: true },
  ],
  defaultCourierId: 'delhivery',
};

function readInitialCart(catalog: Product[]): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<{ productId: number; quantity: number }>;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => {
        const product = catalog.find((p) => p.id === entry.productId);
        if (!product || !Number.isInteger(entry.quantity) || entry.quantity < 1) return null;
        return { productId: product.id, quantity: entry.quantity, product };
      })
      .filter((x): x is CartItem => x !== null);
  } catch {
    return [];
  }
}

function readInitialOrders(): OrderRecord[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OrderRecord[];
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [categories, setCategories] = useState<Category[]>(CATEGORIES);
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [activeCoupons, setActiveCoupons] = useState<Coupon[]>(ACTIVE_COUPONS);
  const [banners, setBanners] = useState<Banner[] | null>(null);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_CONFIG);

  const [route, setRoute] = useState<RouteState>({ route: 'home' });
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readInitialCart(PRODUCTS));
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>(() => readInitialOrders());
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [checkoutInitialMethod, setCheckoutInitialMethod] = useState<PaymentMethod>('UPI');
  const [toast, setToast] = useState<string | null>(null);

  // Sync catalog & UPI merchant config from backend
  useEffect(() => {
    fetch('/api/storefront')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.categories) && data.categories.length) setCategories(data.categories);
        if (Array.isArray(data.products) && data.products.length) setProducts(data.products);
        if (Array.isArray(data.activeCoupons)) {
          setActiveCoupons(data.activeCoupons);
        }
        if (Array.isArray(data.banners)) {
          setBanners(data.banners);
        }
        if (data.storeConfig) setStoreConfig(data.storeConfig);
      })
      .catch(() => {
        // Fallback stays active smoothly
      });
  }, []);

  useEffect(() => {
    try {
      const compact = cartItems.map((i) => ({ productId: i.productId, quantity: i.quantity }));
      localStorage.setItem(CART_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(recentOrders.slice(0, 20)));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentOrders]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const navigate = useCallback((next: RouteState) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const addToCart = useCallback(
    (product: Product, qty = 1) => {
      setCartItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + qty);
          return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
        }
        return [...prev, { productId: product.id, quantity: Math.min(product.stock, qty), product }];
      });
      showToast(`Added ${product.name} to bag`);
    },
    [showToast]
  );

  const updateCartQty = useCallback((productId: number, qty: number) => {
    if (qty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.min(i.product.stock, qty) } : i
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: number) => {
    setCartItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const handleBuyNowWithUpi = useCallback(
    (product: Product, qty: number) => {
      setCartItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id
              ? { ...i, quantity: Math.min(product.stock, existing.quantity + qty) }
              : i
          );
        }
        return [...prev, { productId: product.id, quantity: Math.min(product.stock, qty), product }];
      });
      setCheckoutInitialMethod('UPI');
      navigate({ route: 'checkout' });
    },
    [navigate]
  );

  const handleOrderConfirmed = useCallback((order: OrderRecord) => {
    setRecentOrders((prev) => [order, ...prev.filter((o) => o.orderNumber !== order.orderNumber)]);
    setCartItems([]);
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const featuredProducts = useMemo(() => {
    const feat = products.filter((p) => p.isFeatured);
    return feat.length ? feat : products.slice(0, 6);
  }, [products]);

  const activeProduct = useMemo(() => {
    if (route.route !== 'product' || !route.slug) return null;
    return products.find((p) => p.slug === route.slug) || products[0] || null;
  }, [route, products]);

  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    return products
      .filter((p) => p.id !== activeProduct.id && (p.categorySlug === activeProduct.categorySlug || p.isFeatured))
      .slice(0, 3);
  }, [activeProduct, products]);

  const activeHeroBanner = useMemo(() => {
    if (!banners) return undefined;
    return banners.find((b) => b.placement === 'hero' && b.isActive) || null;
  }, [banners]);

  const activeAnnouncementBanner = useMemo(() => {
    if (!banners) return undefined;
    return banners.find((b) => b.placement === 'announcement' && b.isActive) || null;
  }, [banners]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1F1B16]">
      <Header
        cartCount={cartCount}
        currentRoute={route}
        announcementBanner={activeAnnouncementBanner}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {route.route === 'home' && (
          <HomePage
            categories={categories}
            featuredProducts={featuredProducts}
            totalProducts={products.length}
            activeCoupons={activeCoupons}
            heroBanner={activeHeroBanner}
            onNavigate={navigate}
            onQuickAdd={(p) => addToCart(p, 1)}
          />
        )}

        {route.route === 'shop' && (
          <ShopPage
            categories={categories}
            products={products}
            route={route}
            onNavigate={navigate}
            onQuickAdd={(p) => addToCart(p, 1)}
          />
        )}

        {route.route === 'product' && activeProduct && (
          <ProductDetailPage
            product={activeProduct}
            related={relatedProducts}
            onNavigate={navigate}
            onAddToCart={addToCart}
            onBuyNowWithUpi={handleBuyNowWithUpi}
          />
        )}

        {route.route === 'checkout' && (
          <CheckoutPage
            items={cartItems}
            activeCoupons={activeCoupons}
            storeConfig={storeConfig}
            initialPaymentMethod={checkoutInitialMethod}
            onOrderConfirmed={handleOrderConfirmed}
            onBackToShop={() => navigate({ route: 'shop', filter: 'all' })}
            onViewOrders={() => navigate({ route: 'orders' })}
          />
        )}

        {route.route === 'orders' && (
          <OrdersPage
            recentOrders={recentOrders}
            storeConfig={storeConfig}
            onContinueShopping={() => navigate({ route: 'shop', filter: 'all' })}
          />
        )}

        {route.route === 'admin' && (
          <AdminPage
            storeConfig={storeConfig}
            onConfigUpdated={(nextConfig) => {
              setStoreConfig(nextConfig);
              showToast('Payment and store settings saved');
            }}
            onCatalogUpdated={({ categories: nextCats, products: nextProds }) => {
              setCategories(nextCats);
              setProducts(nextProds);
              showToast('Storefront catalog updated');
            }}
            onMarketingUpdated={({ activeCoupons: nextCoupons, banners: nextBanners }) => {
              if (nextCoupons) setActiveCoupons(nextCoupons);
              if (nextBanners) setBanners(nextBanners);
              showToast('Storefront updated');
            }}
            onExit={() => navigate({ route: 'home' })}
          />
        )}

        {['about', 'contact', 'faq', 'shipping', 'returns', 'privacy', 'terms'].includes(
          route.route
        ) && (
          <InfoPages route={route} storeConfig={storeConfig} onNavigate={navigate} />
        )}
      </main>

      <Footer storeConfig={storeConfig} onNavigate={navigate} />

      <SearchOverlay
        isOpen={searchOpen}
        products={products}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
      />

      <CartDrawer
        isOpen={cartOpen}
        items={cartItems}
        storeConfig={storeConfig}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onCheckout={() => {
          setCheckoutInitialMethod('UPI');
          navigate({ route: 'checkout' });
        }}
        onContinueShopping={() => navigate({ route: 'shop', filter: 'all' })}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-[#1F1B16] text-[#FAF7F2] px-5 py-3 text-center text-xs font-medium shadow-lg whitespace-normal sm:whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
