import {
  Check,
  Download,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Package,
  RefreshCw,
  Save,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminCatalogManager, ImageUploadField } from '../components/AdminCatalogManager.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import type {
  AdminOverview,
  Banner,
  Category,
  ContactMessage,
  Coupon,
  CourierPartner,
  CustomerSummary,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  StoreConfig,
} from '../types.ts';
import { formatInr, formatOrderDate } from '../utils/format.ts';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'banners'
  | 'messages'
  | 'settings';

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CRAFTING_DISPATCH', label: 'Preparing Dispatch' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const TAB_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: FolderOpen },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'banners', label: 'Banners', icon: ImageIcon },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AdminPageProps {
  storeConfig: StoreConfig;
  onConfigUpdated: (nextConfig: StoreConfig) => void;
  onCatalogUpdated: (next: { categories: Category[]; products: Product[] }) => void;
  onMarketingUpdated: (next: { activeCoupons?: Coupon[]; banners?: Banner[] }) => void;
  onExit: () => void;
}

export function AdminPage({
  storeConfig,
  onConfigUpdated,
  onCatalogUpdated,
  onMarketingUpdated,
  onExit,
}: AdminPageProps) {
  const [token, setToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [envManagedAuth, setEnvManagedAuth] = useState(false);
  const [needsClaim, setNeedsClaim] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  // Tracking number & courier partner drafts keyed by orderNumber
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [courierDrafts, setCourierDrafts] = useState<Record<string, string>>({});
  const [exportingCsv, setExportingCsv] = useState(false);

  // Custom courier partner input in Settings
  const [newCourierName, setNewCourierName] = useState('');
  const [newCourierUrl, setNewCourierUrl] = useState('');

  // Admin account credential update form in Settings
  const [credCurrentPassword, setCredCurrentPassword] = useState('');
  const [credNewEmail, setCredNewEmail] = useState('');
  const [credNewPassword, setCredNewPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);

  // Coupon form state
  const [couponCode, setCouponCode] = useState('');
  const [couponDesc, setCouponDesc] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'flat'>('percent');
  const [couponValue, setCouponValue] = useState(10);
  const [couponMinOrder, setCouponMinOrder] = useState(2500);
  const [couponMaxDiscount, setCouponMaxDiscount] = useState(1500);
  const [savingCoupon, setSavingCoupon] = useState(false);

  // Banner form state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCta, setBannerCta] = useState('Explore Collection');
  const [bannerPlacement, setBannerPlacement] = useState<'hero' | 'announcement'>('hero');
  const [bannerCoupon, setBannerCoupon] = useState('');
  const [bannerImage, setBannerImage] = useState('');
  const [savingBanner, setSavingBanner] = useState(false);

  // Editable payment & store settings form
  const [form, setForm] = useState<StoreConfig>(storeConfig);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setForm(storeConfig);
  }, [storeConfig]);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data) => {
        setNeedsClaim(Boolean(data.needsClaim));
        setEnvManagedAuth(Boolean(data.envManaged));
      })
      .catch(() => {})
      .finally(() => setLoadingStatus(false));
  }, []);

  const flashNotice = (text: string, isError = false) => {
    setNotice({ text, isError });
  };

  const loadOverview = useCallback(async (activeToken: string) => {
    setRefreshing(true);
    try {
      const resp = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (resp.status === 401) {
        setToken(null);
        return;
      }
      const data = await resp.json();
      if (data.adminEmail) {
        setAdminEmail(data.adminEmail);
        setCredNewEmail(data.adminEmail);
      }
      setEnvManagedAuth(Boolean(data.envManaged));
      setOverview(data.overview || null);
      const nextOrders: OrderRecord[] = data.orders || [];
      setOrders(nextOrders);
      setTrackingDrafts(
        Object.fromEntries(nextOrders.map((o) => [o.orderNumber, o.trackingNumber || '']))
      );
      setCourierDrafts(
        Object.fromEntries(nextOrders.map((o) => [o.orderNumber, o.courierPartner || '']))
      );
      setCustomers(data.customers || []);
      setCoupons(data.coupons || []);
      setBanners(data.banners || []);
      setMessages(data.messages || []);
      if (data.storeConfig) {
        setForm(data.storeConfig);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadOverview(token);
    }
  }, [token, loadOverview]);

  const maxChartRevenue = useMemo(() => {
    if (!overview?.salesSeries?.length) return 1;
    return Math.max(1, ...overview.salesSeries.map((pt) => pt.revenue));
  }, [overview]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (needsClaim && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    const endpoint = needsClaim ? '/api/admin/claim' : '/api/admin/login';
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          needsClaim
            ? { email: loginEmail, password, confirmPassword }
            : { email: loginEmail, password }
        ),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setNeedsClaim(false);
      setAdminEmail(data.adminEmail || loginEmail);
      setCredNewEmail(data.adminEmail || loginEmail);
      setToken(data.token);
    } catch {
      setAuthError('Network error. Please retry.');
    }
  };

  const handleSignOut = async () => {
    if (token) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken(null);
    setAdminEmail('');
  };

  const updateOrder = async (
    orderNumber: string,
    patch: {
      orderStatus?: OrderStatus;
      paymentStatus?: PaymentStatus;
      courierPartner?: string;
      trackingNumber?: string;
    }
  ) => {
    if (!token) return;
    setNotice(null);
    const resp = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    const data = await resp.json();
    if (!resp.ok) {
      flashNotice(data.error || 'Could not update order.', true);
      return;
    }
    flashNotice(`Order ${orderNumber} updated.`);
    loadOverview(token);
  };

  const handleExportCsv = async () => {
    if (!token) return;
    setExportingCsv(true);
    try {
      const resp = await fetch('/api/admin/orders/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) {
        flashNotice('Could not export orders CSV.', true);
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aurelia-orders.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      flashNotice('Orders CSV downloaded.');
    } catch {
      flashNotice('Network error exporting CSV.', true);
    } finally {
      setExportingCsv(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setNotice(null);
    setSavingCoupon(true);
    try {
      const resp = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: couponCode,
          description: couponDesc,
          discountType: couponType,
          discountValue: Number(couponValue),
          minOrderInr: Number(couponMinOrder),
          maxDiscountInr: Number(couponMaxDiscount),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        flashNotice(data.error || 'Could not create coupon.', true);
        return;
      }
      setCoupons(data.coupons || []);
      onMarketingUpdated({ activeCoupons: data.activeCoupons || [] });
      setCouponCode('');
      setCouponDesc('');
      flashNotice(`Coupon ${data.coupon.code} created and live.`);
    } catch {
      flashNotice('Network error creating coupon.', true);
    } finally {
      setSavingCoupon(false);
    }
  };

  const toggleCoupon = async (c: Coupon) => {
    if (!token) return;
    const nextActive = c.isActive === false;
    const resp = await fetch(`/api/admin/coupons/${c.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isActive: nextActive }),
    });
    const data = await resp.json();
    if (resp.ok) {
      setCoupons(data.coupons || []);
      onMarketingUpdated({ activeCoupons: data.activeCoupons || [] });
    }
  };

  const deleteCoupon = async (c: Coupon) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/coupons/${c.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      setCoupons(data.coupons || []);
      onMarketingUpdated({ activeCoupons: data.activeCoupons || [] });
      flashNotice(`Coupon ${c.code} removed.`);
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setNotice(null);
    setSavingBanner(true);
    try {
      const resp = await fetch('/api/admin/banners', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: bannerTitle,
          subtitle: bannerSubtitle,
          ctaText: bannerCta,
          placement: bannerPlacement,
          couponCode: bannerCoupon,
          imageUrl: bannerImage,
          isActive: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        flashNotice(data.error || 'Could not publish banner.', true);
        return;
      }
      setBanners(data.banners || []);
      onMarketingUpdated({ banners: data.activeBanners || [] });
      setBannerTitle('');
      setBannerSubtitle('');
      setBannerCoupon('');
      setBannerImage('');
      flashNotice('Banner published to storefront.');
    } catch {
      flashNotice('Network error publishing banner.', true);
    } finally {
      setSavingBanner(false);
    }
  };

  const toggleBanner = async (b: Banner) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/banners/${b.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isActive: !b.isActive }),
    });
    const data = await resp.json();
    if (resp.ok) {
      setBanners(data.banners || []);
      onMarketingUpdated({ banners: data.activeBanners || [] });
    }
  };

  const deleteBanner = async (b: Banner) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/banners/${b.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      setBanners(data.banners || []);
      onMarketingUpdated({ banners: data.activeBanners || [] });
      flashNotice('Banner removed.');
    }
  };

  const updateMessageStatus = async (m: ContactMessage, status: 'open' | 'resolved') => {
    if (!token) return;
    const resp = await fetch(`/api/admin/messages/${encodeURIComponent(m.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const data = await resp.json();
    if (resp.ok) {
      setMessages(data.messages || []);
      loadOverview(token);
    }
  };

  const deleteMessage = async (m: ContactMessage) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/messages/${encodeURIComponent(m.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      setMessages(data.messages || []);
      loadOverview(token);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setNotice(null);
    setSavingSettings(true);
    try {
      const resp = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          upiEnabled: form.upiEnabled,
          upiMerchantVpa: form.upiMerchantVpa,
          upiMerchantName: form.upiMerchantName,
          codEnabled: form.codEnabled,
          codFeeInr: Number(form.codFeeInr),
          codFreeThresholdInr: Number(form.codFreeThresholdInr),
          cardsEnabled: form.cardsEnabled,
          gstEnabled: form.gstEnabled,
          gstPercent: Number(form.gstPercent),
          freeShippingThreshold: Number(form.freeShippingThreshold),
          shippingChargeInr: Number(form.shippingChargeInr),
          whatsappNumber: form.whatsappNumber,
          supportPhone: form.supportPhone,
          supportEmail: form.supportEmail,
          atelierAddress: form.atelierAddress,
          courierPartners: form.courierPartners,
          defaultCourierId: form.defaultCourierId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        flashNotice(data.error || 'Could not save settings.', true);
        return;
      }
      if (data.storeConfig) {
        setForm(data.storeConfig);
        onConfigUpdated(data.storeConfig);
      }
      flashNotice('Settings saved. Checkout, delivery partners, and pricing updated immediately.');
    } catch {
      flashNotice('Network error while saving settings.', true);
    } finally {
      setSavingSettings(false);
    }
  };

  const addCourierPartner = () => {
    const name = newCourierName.trim();
    if (name.length < 2) {
      flashNotice('Enter a courier partner name (at least 2 characters).', true);
      return;
    }
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `courier-${Date.now()}`;
    const existing = form.courierPartners || [];
    if (existing.some((c) => c.id === id)) {
      flashNotice(`${name} is already in your delivery partners list.`, true);
      return;
    }
    const next: CourierPartner[] = [
      ...existing,
      {
        id,
        name,
        trackingUrlTemplate: newCourierUrl.trim(),
        isEnabled: true,
      },
    ];
    setForm({ ...form, courierPartners: next });
    setNewCourierName('');
    setNewCourierUrl('');
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setNotice(null);
    setSavingCreds(true);
    try {
      const resp = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: credCurrentPassword,
          email: credNewEmail,
          newPassword: credNewPassword || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        flashNotice(data.error || 'Could not update admin login details.', true);
        return;
      }
      setAdminEmail(data.adminEmail);
      setCredCurrentPassword('');
      setCredNewPassword('');
      flashNotice('Admin login email & password updated. Use them on your next sign-in.');
    } catch {
      flashNotice('Network error updating credentials.', true);
    } finally {
      setSavingCreds(false);
    }
  };

  if (loadingStatus) {
    return <div className="py-20 text-center text-sm text-[#625A50]">Loading Admin Console...</div>;
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <div className="border border-[#1F1B16]/12 bg-white p-8">
          <p className="text-xs tracking-[0.2em] text-[#8F6D38]">AURELIA Atelier</p>
          <div className="mt-3 flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-[#1F1B16]" />
            <h1 className="font-display text-3xl text-[#1F1B16]">
              {needsClaim ? 'Claim Owner Admin Account' : 'Administrator Sign In'}
            </h1>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#625A50]">
            {needsClaim
              ? 'First-run setup: create your owner Email ID and Password (6+ characters) to unlock store management, delivery partners, catalog uploads, orders, and payment settings.'
              : 'Sign in with the Email ID and Password you created to manage products, categories, orders, delivery partners, coupons, banners, messages, and settings.'}
          </p>
          <form onSubmit={handleAuth} className="mt-6 space-y-4">
            <label className="block text-xs text-[#625A50]">
              Admin Email ID *
              <input
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@aureliajewels.in"
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              {needsClaim ? 'Create Password *' : 'Password *'}
              <input
                type="password"
                required
                minLength={needsClaim ? 6 : 1}
                autoComplete={needsClaim ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            {needsClaim && (
              <label className="block text-xs text-[#625A50]">
                Confirm Password *
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
            )}
            {authError && <p className="text-xs text-[#9B3B2E]">{authError}</p>}
            <button
              type="submit"
              className="w-full bg-[#1F1B16] py-3 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] cursor-pointer"
            >
              {needsClaim ? 'Create Admin Account & Enter' : 'Sign In to Admin Portal'}
            </button>
          </form>
          <button
            type="button"
            onClick={onExit}
            className="mt-5 w-full text-center text-xs text-[#625A50] hover:text-[#1F1B16] cursor-pointer"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1440px] px-4 py-8 sm:py-10 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1F1B16]/10 pb-6">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#8F6D38]">
            Admin Console{adminEmail ? ` · ${adminEmail}` : ''}
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl text-[#1F1B16]">AURELIA Store Management</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadOverview(token)}
            className="inline-flex items-center gap-1.5 border border-[#1F1B16]/20 bg-white px-3.5 py-2 text-xs text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            className="border border-[#1F1B16]/20 bg-white px-4 py-2 text-xs text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
          >
            View Storefront
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="border border-[#1F1B16]/15 px-3.5 py-2 text-xs text-[#625A50] hover:bg-[#F4EFE6] hover:text-[#1F1B16] cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Horizontal 9-Tab Bar matching Aurelia */}
      <nav
        aria-label="Admin portal sections"
        className="mt-6 flex gap-1.5 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 border-b border-[#1F1B16]/10 pb-3"
      >
        {TAB_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-2 border px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'border-[#1F1B16] bg-[#1F1B16] text-[#FAF7F2]'
                  : 'border-[#1F1B16]/12 bg-white text-[#4F473E] hover:bg-[#F4EFE6] hover:text-[#1F1B16]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {notice && tab !== 'products' && tab !== 'categories' && (
        <p
          className={`mt-6 border px-4 py-3 text-xs ${
            notice.isError
              ? 'border-[#9B3B2E]/25 bg-[#FBF2F0] text-[#7A291F]'
              : 'border-[#B08A4E]/40 bg-[#F4EFE6] text-[#1F1B16]'
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* 1. OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">Total Sales</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#1F1B16]">
                {formatInr(overview.kpis.totalSalesInr)}
              </p>
            </div>
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">Total Orders</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#1F1B16]">
                {overview.kpis.totalOrders}
              </p>
            </div>
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">Customers</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#1F1B16]">
                {overview.kpis.totalCustomers}
              </p>
            </div>
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">Products (Active)</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#1F1B16]">
                {overview.kpis.activeProducts}
                <span className="text-base text-[#8A8074]"> / {overview.kpis.totalProducts}</span>
              </p>
            </div>
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">UPI Verified</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#8F6D38]">
                {formatInr(overview.kpis.upiRevenueInr)}
              </p>
            </div>
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">Pending Orders / UPI</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#1F1B16]">
                {overview.kpis.pendingOrders}
                <span className="text-base text-[#8A8074]">
                  {' '}
                  ({overview.kpis.pendingUpiCount} UPI)
                </span>
              </p>
            </div>
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">Delivered Orders</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#1F1B16]">
                {overview.kpis.deliveredOrders}
              </p>
            </div>
            <div className="border border-[#1F1B16]/10 bg-white p-5">
              <p className="text-xs text-[#8A8074]">Open Enquiries</p>
              <p className="mt-2 font-display text-3xl tabular-nums text-[#1F1B16]">
                {overview.kpis.openMessages}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 14-Day Sales Revenue */}
            <section className="lg:col-span-8 border border-[#1F1B16]/10 bg-white p-6">
              <div className="flex items-baseline justify-between border-b border-[#1F1B16]/10 pb-3">
                <h2 className="font-display text-2xl text-[#1F1B16]">14-Day Sales Revenue</h2>
                <span className="text-xs text-[#8A8074] tabular-nums">
                  {overview.kpis.cancelledOrders} cancelled
                </span>
              </div>
              <div className="mt-6 flex h-52 items-end gap-1.5 sm:gap-2.5">
                {overview.salesSeries.map((pt) => {
                  const pct = pt.revenue > 0 ? Math.max(8, (pt.revenue / maxChartRevenue) * 100) : 2;
                  const shortDate = pt.date.slice(5);
                  return (
                    <div
                      key={pt.date}
                      className="flex flex-1 flex-col items-center justify-end gap-2 h-full"
                      title={`${pt.date}: ${formatInr(pt.revenue)} (${pt.orders} order${pt.orders === 1 ? '' : 's'})`}
                    >
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full transition-all ${
                            pt.revenue > 0 ? 'bg-[#B08A4E]/85' : 'bg-[#EAE1D3]'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[#8A8074] tabular-nums hidden sm:block">
                        {shortDate}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Low Stock Alerts */}
            <section className="lg:col-span-4 border border-[#1F1B16]/10 bg-white p-6">
              <div className="flex items-baseline justify-between border-b border-[#1F1B16]/10 pb-3">
                <h2 className="font-display text-2xl text-[#1F1B16]">Low Stock Alerts</h2>
                <button
                  type="button"
                  onClick={() => setTab('products')}
                  className="text-xs text-[#8F6D38] hover:underline cursor-pointer"
                >
                  Manage
                </button>
              </div>
              {overview.lowStockProducts.length === 0 ? (
                <p className="mt-6 text-xs text-[#625A50]">All designs are well stocked.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#1F1B16]/8">
                  {overview.lowStockProducts.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-[#1F1B16]">{p.name}</p>
                        <p className="font-mono text-[11px] text-[#8A8074]">{p.sku}</p>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-medium tabular-nums ${
                          p.stock <= 3 ? 'text-[#9B3B2E]' : 'text-[#8F6D38]'
                        }`}
                      >
                        {p.stock} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 2. PRODUCTS */}
      {tab === 'products' && (
        <AdminCatalogManager
          token={token}
          mode="products"
          onCatalogUpdated={(next) => {
            onCatalogUpdated(next);
            loadOverview(token);
          }}
        />
      )}

      {/* 3. CATEGORIES */}
      {tab === 'categories' && (
        <AdminCatalogManager
          token={token}
          mode="collections"
          onCatalogUpdated={(next) => {
            onCatalogUpdated(next);
            loadOverview(token);
          }}
        />
      )}

      {/* 4. ORDERS */}
      {tab === 'orders' && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#625A50] tabular-nums">
              Showing {orders.length} order{orders.length === 1 ? '' : 's'}
            </p>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exportingCsv}
              className="inline-flex items-center gap-2 border border-[#1F1B16] bg-white px-4 py-2 text-xs font-medium text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exportingCsv ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-[#1F1B16]/10 bg-white">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#1F1B16]/10 bg-[#F4EFE6] text-xs text-[#625A50]">
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Payment / UTR</th>
                  <th className="px-4 py-3 font-medium">Order Status</th>
                  <th className="px-4 py-3 font-medium">Delivery Partner &amp; AWB</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium text-right">Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1B16]/8">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-[#625A50]">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.orderNumber}>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-xs font-medium text-[#1F1B16]">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#8A8074]">
                          {formatOrderDate(order.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-[#1F1B16]">{order.shippingAddress.recipientName}</p>
                        <p className="text-xs text-[#625A50] tabular-nums">
                          {order.shippingAddress.city} · {order.shippingAddress.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-[#1F1B16]">
                          {order.paymentMethod} · {order.paymentStatus.replace(/_/g, ' ')}
                        </p>
                        <p className="font-mono text-[11px] text-[#625A50]">
                          {order.utrNumber || 'Awaiting UTR'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Order status for ${order.orderNumber}`}
                          value={order.orderStatus}
                          onChange={(e) =>
                            updateOrder(order.orderNumber, {
                              orderStatus: e.target.value as OrderStatus,
                            })
                          }
                          className="border border-[#1F1B16]/20 bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                        >
                          {ORDER_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1.5">
                          <select
                            aria-label={`Delivery partner for ${order.orderNumber}`}
                            value={courierDrafts[order.orderNumber] ?? ''}
                            onChange={(e) =>
                              setCourierDrafts((prev) => ({
                                ...prev,
                                [order.orderNumber]: e.target.value,
                              }))
                            }
                            className="w-44 border border-[#1F1B16]/20 bg-[#FAF7F2] px-2 py-1 text-xs text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                          >
                            <option value="">Select Courier</option>
                            {(form.courierPartners || [])
                              .filter((p) => p.isEnabled || p.name === courierDrafts[order.orderNumber])
                              .map((p) => (
                                <option key={p.id} value={p.name}>
                                  {p.name}
                                </option>
                              ))}
                          </select>
                          <div className="flex items-center gap-1.5">
                            <input
                              value={trackingDrafts[order.orderNumber] ?? ''}
                              onChange={(e) =>
                                setTrackingDrafts((prev) => ({
                                  ...prev,
                                  [order.orderNumber]: e.target.value,
                                }))
                              }
                              placeholder="AWB / Tracking ID"
                              className="w-32 border border-[#1F1B16]/20 bg-[#FAF7F2] px-2 py-1 text-xs font-mono text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateOrder(order.orderNumber, {
                                  courierPartner: courierDrafts[order.orderNumber] ?? '',
                                  trackingNumber: trackingDrafts[order.orderNumber] ?? '',
                                })
                              }
                              className="border border-[#1F1B16]/25 px-2 py-1 text-[11px] text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#1F1B16]">
                        {formatInr(order.pricing.totalInr)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {order.paymentStatus !== 'PAID' && order.paymentMethod === 'UPI' ? (
                          <button
                            type="button"
                            onClick={() => updateOrder(order.orderNumber, { paymentStatus: 'PAID' })}
                            className="inline-flex items-center gap-1 border border-[#1F1B16] px-2.5 py-1 text-[11px] text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                            <span>Verify Paid</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#8A8074]">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. CUSTOMERS */}
      {tab === 'customers' && (
        <div className="mt-8 overflow-x-auto border border-[#1F1B16]/10 bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1F1B16]/10 bg-[#F4EFE6] text-xs text-[#625A50]">
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">City</th>
                <th className="px-4 py-3 font-medium text-right">Orders</th>
                <th className="px-4 py-3 font-medium text-right">Total Spent</th>
                <th className="px-4 py-3 font-medium text-right">Last Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F1B16]/8">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-xs text-[#625A50]">
                    Customers will appear automatically after orders are placed.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.key}>
                    <td className="px-4 py-3.5 font-medium text-[#1F1B16]">{c.name}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#4F473E] tabular-nums">
                      {c.phone}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#625A50]">{c.email || '—'}</td>
                    <td className="px-4 py-3.5 text-xs text-[#4F473E]">{c.city}</td>
                    <td className="px-4 py-3.5 text-right text-xs tabular-nums text-[#1F1B16]">
                      {c.orderCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#1F1B16]">
                      {formatInr(c.totalSpentInr)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-[#8A8074]">
                      {formatOrderDate(c.lastOrderAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. COUPONS */}
      {tab === 'coupons' && (
        <div className="mt-8 space-y-8">
          <form onSubmit={handleCreateCoupon} className="border border-[#1F1B16]/12 bg-white p-6 space-y-5">
            <h2 className="font-display text-2xl text-[#1F1B16] border-b border-[#1F1B16]/10 pb-3">
              Create Promo Coupon
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="block text-xs text-[#625A50]">
                Coupon Code *
                <input
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="DIWALI15"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 font-mono text-sm uppercase text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Discount Type
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat')}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Flat Amount (₹)</option>
                </select>
              </label>
              <label className="block text-xs text-[#625A50]">
                Value ({couponType === 'percent' ? '%' : '₹'}) *
                <input
                  type="number"
                  required
                  min={1}
                  max={couponType === 'percent' ? 80 : 100000}
                  value={couponValue}
                  onChange={(e) => setCouponValue(Number(e.target.value))}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Minimum Order (₹)
                <input
                  type="number"
                  min={0}
                  value={couponMinOrder}
                  onChange={(e) => setCouponMinOrder(Number(e.target.value))}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Max Discount Cap (₹)
                <input
                  type="number"
                  min={0}
                  disabled={couponType === 'flat'}
                  value={couponType === 'flat' ? couponValue : couponMaxDiscount}
                  onChange={(e) => setCouponMaxDiscount(Number(e.target.value))}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] disabled:opacity-50 focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Description
                <input
                  value={couponDesc}
                  onChange={(e) => setCouponDesc(e.target.value)}
                  placeholder="Optional storefront copy"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingCoupon}
                className="bg-[#1F1B16] px-6 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-60 cursor-pointer"
              >
                {savingCoupon ? 'Creating...' : 'Create Coupon'}
              </button>
            </div>
          </form>

          <div className="overflow-x-auto border border-[#1F1B16]/10 bg-white">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#1F1B16]/10 bg-[#F4EFE6] text-xs text-[#625A50]">
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Offer</th>
                  <th className="px-4 py-3 font-medium">Min Order</th>
                  <th className="px-4 py-3 font-medium">State</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1B16]/8">
                {coupons.map((c) => {
                  const active = c.isActive !== false;
                  return (
                    <tr key={c.id}>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#1F1B16]">
                        {c.code}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#4F473E]">
                        <p className="text-[#1F1B16]">
                          {c.discountType === 'percent'
                            ? `${c.discountValue}% off (up to ${formatInr(c.maxDiscountInr)})`
                            : `Flat ${formatInr(c.discountValue)} off`}
                        </p>
                        <p className="text-[#8A8074]">{c.description}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-[#4F473E]">
                        {formatInr(c.minOrderInr)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className={active ? 'text-[#8F6D38]' : 'text-[#8A8074]'}>
                          {active ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleCoupon(c)}
                            className="border border-[#1F1B16]/20 px-2.5 py-1 text-[11px] text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                          >
                            {active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCoupon(c)}
                            aria-label={`Delete coupon ${c.code}`}
                            className="p-1 text-[#8A8074] hover:text-[#9B3B2E] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. BANNERS */}
      {tab === 'banners' && (
        <div className="mt-8 space-y-8">
          <form onSubmit={handleCreateBanner} className="border border-[#1F1B16]/12 bg-white p-6 space-y-5">
            <h2 className="font-display text-2xl text-[#1F1B16] border-b border-[#1F1B16]/10 pb-3">
              Publish Campaign or Announcement Banner
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs text-[#625A50]">
                Placement
                <select
                  value={bannerPlacement}
                  onChange={(e) => setBannerPlacement(e.target.value as 'hero' | 'announcement')}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                >
                  <option value="hero">Homepage Hero Banner</option>
                  <option value="announcement">Top Announcement Strip</option>
                </select>
              </label>
              <label className="block text-xs text-[#625A50]">
                Coupon Code (Optional)
                <input
                  value={bannerCoupon}
                  onChange={(e) => setBannerCoupon(e.target.value.toUpperCase())}
                  placeholder="AURELIA10"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 font-mono text-sm uppercase text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50] sm:col-span-2">
                {bannerPlacement === 'hero' ? 'Hero Headline *' : 'Announcement Text *'}
                <input
                  required
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder={
                    bannerPlacement === 'hero'
                      ? 'Luminous heritage, shaped for quiet everyday grace'
                      : 'Complimentary insured delivery above ₹5,000 · Instant zero-fee UPI checkout'
                  }
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              {bannerPlacement === 'hero' && (
                <>
                  <label className="block text-xs text-[#625A50]">
                    Subtitle
                    <input
                      value={bannerSubtitle}
                      onChange={(e) => setBannerSubtitle(e.target.value)}
                      placeholder="Short editorial campaign note"
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs text-[#625A50]">
                    CTA Button Text
                    <input
                      value={bannerCta}
                      onChange={(e) => setBannerCta(e.target.value)}
                      placeholder="Explore Collection"
                      className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </label>
                </>
              )}
            </div>
            {bannerPlacement === 'hero' && (
              <ImageUploadField
                label="Hero Banner Image *"
                value={bannerImage}
                token={token}
                onChange={setBannerImage}
                onError={(msg) => flashNotice(msg, true)}
              />
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingBanner}
                className="bg-[#1F1B16] px-6 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-60 cursor-pointer"
              >
                {savingBanner ? 'Publishing...' : 'Publish Banner'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {banners.map((b) => (
              <div key={b.id} className="border border-[#1F1B16]/10 bg-white overflow-hidden flex flex-col">
                {b.placement === 'hero' && (
                  <div className="aspect-[16/7] w-full bg-[#EAE1D3] overflow-hidden">
                    <SafeImage
                      src={b.imageUrl}
                      alt={b.title}
                      className={`h-full w-full object-cover ${b.isActive ? '' : 'opacity-45 grayscale'}`}
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#8F6D38]">
                    {b.placement === 'hero' ? 'Hero Banner' : 'Announcement Strip'} ·{' '}
                    {b.isActive ? 'Live' : 'Hidden'}
                  </p>
                  <p className="mt-1.5 font-display text-2xl text-[#1F1B16]">{b.title}</p>
                  {b.subtitle && <p className="mt-1 text-xs text-[#625A50] flex-1">{b.subtitle}</p>}
                  <div className="mt-4 flex items-center justify-between border-t border-[#1F1B16]/10 pt-3">
                    <span className="font-mono text-[11px] text-[#8A8074]">
                      {b.couponCode ? `Code: ${b.couponCode}` : b.ctaText}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleBanner(b)}
                        className="border border-[#1F1B16]/20 px-2.5 py-1 text-[11px] text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                      >
                        {b.isActive ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBanner(b)}
                        aria-label="Delete banner"
                        className="p-1 text-[#8A8074] hover:text-[#9B3B2E] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. MESSAGES */}
      {tab === 'messages' && (
        <div className="mt-8 border border-[#1F1B16]/10 bg-white divide-y divide-[#1F1B16]/10">
          {messages.length === 0 ? (
            <p className="p-10 text-center text-xs text-[#625A50]">
              No customer enquiries yet. Messages from the Contact page appear here.
            </p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <p className="text-xs text-[#8A8074]">
                    {m.name} · {m.email}
                    {m.phone ? ` · ${m.phone}` : ''} · {m.topic} ·{' '}
                    <span className={m.status === 'open' ? 'text-[#8F6D38]' : 'text-[#625A50]'}>
                      {m.status === 'open' ? 'Open' : 'Resolved'}
                    </span>
                  </p>
                  <p className="text-sm text-[#1F1B16] leading-relaxed">{m.message}</p>
                  <p className="text-[11px] text-[#8A8074]">{formatOrderDate(m.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateMessageStatus(m, m.status === 'open' ? 'resolved' : 'open')
                    }
                    className="border border-[#1F1B16]/25 px-3 py-1.5 text-[11px] text-[#1F1B16] hover:bg-[#F4EFE6] cursor-pointer"
                  >
                    {m.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMessage(m)}
                    aria-label={`Delete message from ${m.name}`}
                    className="p-1.5 text-[#8A8074] hover:text-[#9B3B2E] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 9. SETTINGS */}
      {tab === 'settings' && (
        <>
        <form onSubmit={handleSaveSettings} className="mt-8 space-y-6 sm:space-y-8 max-w-4xl">
          {/* UPI Settings */}
          <section className="border border-[#1F1B16]/10 bg-white p-4 sm:p-6 md:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#1F1B16]/10 pb-4">
              <div>
                <h2 className="font-display text-2xl text-[#1F1B16]">UPI Instant Pay Details</h2>
                <p className="mt-1 text-xs text-[#625A50]">
                  Add or update your merchant UPI ID anytime. Dynamic QR codes and app links update
                  automatically for every new order.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1B16] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={form.upiEnabled}
                  onChange={(e) => setForm({ ...form, upiEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#1F1B16]"
                />
                <span>{form.upiEnabled ? 'Enabled' : 'Disabled'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs text-[#625A50]">
                Merchant UPI ID (VPA)
                <input
                  required={form.upiEnabled}
                  value={form.upiMerchantVpa}
                  onChange={(e) => setForm({ ...form, upiMerchantVpa: e.target.value })}
                  placeholder="yourname@okicici"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 font-mono text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Business / Account Display Name
                <input
                  required={form.upiEnabled}
                  value={form.upiMerchantName}
                  onChange={(e) => setForm({ ...form, upiMerchantName: e.target.value })}
                  placeholder="AURELIA Jewels"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Cash on Delivery & Cards */}
          <section className="border border-[#1F1B16]/10 bg-white p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#1F1B16]/10 pb-4">
              <div>
                <h2 className="font-display text-2xl text-[#1F1B16]">Cash on Delivery (COD)</h2>
                <p className="mt-1 text-xs text-[#625A50]">
                  Turn COD on or off, and adjust handling fees whenever needed.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1B16] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={form.codEnabled}
                  onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#1F1B16]"
                />
                <span>{form.codEnabled ? 'Enabled' : 'Disabled'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs text-[#625A50]">
                COD Handling Fee (₹) — set 0 for free
                <input
                  type="number"
                  min={0}
                  max={2000}
                  value={form.codFeeInr}
                  onChange={(e) => setForm({ ...form, codFeeInr: Number(e.target.value) })}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Waive COD Fee Above (₹)
                <input
                  type="number"
                  min={0}
                  value={form.codFreeThresholdInr}
                  onChange={(e) => setForm({ ...form, codFreeThresholdInr: Number(e.target.value) })}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
            </div>

            <div className="border-t border-[#1F1B16]/10 pt-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#1F1B16]">Cards &amp; NetBanking (Razorpay)</p>
                <p className="mt-0.5 text-xs text-[#625A50]">
                  {form.razorpayConfigured
                    ? 'Razorpay gateway keys detected in server environment.'
                    : 'Optional: add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets when you want live card checkout.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1B16] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={form.cardsEnabled}
                  onChange={(e) => setForm({ ...form, cardsEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#1F1B16]"
                />
                <span>{form.cardsEnabled ? 'Shown' : 'Hidden'}</span>
              </label>
            </div>
          </section>

          {/* Optional GST & Shipping */}
          <section className="border border-[#1F1B16]/10 bg-white p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#1F1B16]/10 pb-4">
              <div>
                <h2 className="font-display text-2xl text-[#1F1B16]">GST (Optional Tax)</h2>
                <p className="mt-1 text-xs text-[#625A50]">
                  Currently{' '}
                  {form.gstEnabled
                    ? `active at ${form.gstPercent}%`
                    : 'disabled — no GST is added at checkout or on receipts'}
                  . Enable later whenever required.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1B16] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={form.gstEnabled}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      gstEnabled: e.target.checked,
                      gstPercent: e.target.checked && form.gstPercent === 0 ? 3 : form.gstPercent,
                    })
                  }
                  className="h-4 w-4 accent-[#1F1B16]"
                />
                <span>{form.gstEnabled ? 'Enabled' : 'Disabled'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs text-[#625A50]">
                GST Percentage (%)
                <input
                  type="number"
                  min={0}
                  max={28}
                  step="0.1"
                  disabled={!form.gstEnabled}
                  value={form.gstPercent}
                  onChange={(e) => setForm({ ...form, gstPercent: Number(e.target.value) })}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] disabled:opacity-50 focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Free Shipping Above (₹)
                <input
                  type="number"
                  min={0}
                  value={form.freeShippingThreshold}
                  onChange={(e) =>
                    setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
                  }
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Shipping Charge (₹)
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={form.shippingChargeInr}
                  onChange={(e) =>
                    setForm({ ...form, shippingChargeInr: Number(e.target.value) })
                  }
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm tabular-nums text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Store Contact Details */}
          <section className="border border-[#1F1B16]/10 bg-white p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-2xl text-[#1F1B16] border-b border-[#1F1B16]/10 pb-3">
              Store Contact &amp; Address
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs text-[#625A50]">
                WhatsApp Number (with country code)
                <input
                  value={form.whatsappNumber}
                  onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                  placeholder="919876543210"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 font-mono text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="block text-xs text-[#625A50]">
                Support Phone
                <input
                  value={form.supportPhone}
                  onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
            </div>
            <label className="block text-xs text-[#625A50]">
              Support Email
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
            <label className="block text-xs text-[#625A50]">
              Atelier / Business Address
              <input
                value={form.atelierAddress}
                onChange={(e) => setForm({ ...form, atelierAddress: e.target.value })}
                className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
              />
            </label>
          </section>

          {/* Delivery & Courier Partners */}
          <section className="border border-[#1F1B16]/10 bg-white p-4 sm:p-6 md:p-8 space-y-5">
            <div className="border-b border-[#1F1B16]/10 pb-4">
              <h2 className="font-display text-2xl text-[#1F1B16]">Delivery &amp; Courier Partners</h2>
              <p className="mt-1 text-xs text-[#625A50]">
                Choose which shipping partners (Flipkart, Amazon, Delhivery, Valmo, or custom) are
                available when fulfilling orders. Use <span className="font-mono">{'{tracking}'}</span>{' '}
                in a tracking URL template to auto-link customer AWB numbers.
              </p>
            </div>

            <div className="space-y-3">
              {(form.courierPartners || []).map((partner, idx) => (
                <div
                  key={partner.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 border border-[#1F1B16]/10 bg-[#FAF7F2] p-3.5 items-center"
                >
                  <div className="md:col-span-3 flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={partner.isEnabled}
                      onChange={(e) => {
                        const next = [...form.courierPartners];
                        next[idx] = { ...partner, isEnabled: e.target.checked };
                        setForm({ ...form, courierPartners: next });
                      }}
                      className="h-4 w-4 accent-[#1F1B16]"
                    />
                    <span className="text-sm font-medium text-[#1F1B16]">{partner.name}</span>
                  </div>
                  <div className="md:col-span-7">
                    <input
                      value={partner.trackingUrlTemplate}
                      onChange={(e) => {
                        const next = [...form.courierPartners];
                        next[idx] = { ...partner, trackingUrlTemplate: e.target.value };
                        setForm({ ...form, courierPartners: next });
                      }}
                      placeholder="https://courier.example/track/{tracking}"
                      className="w-full border border-[#1F1B16]/20 bg-white px-3 py-1.5 font-mono text-xs text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#625A50]">
                      <input
                        type="radio"
                        name="defaultCourier"
                        checked={form.defaultCourierId === partner.id}
                        onChange={() => setForm({ ...form, defaultCourierId: partner.id })}
                        className="accent-[#1F1B16]"
                      />
                      <span>Default</span>
                    </label>
                    {!['flipkart', 'amazon', 'delhivery', 'valmo'].includes(partner.id) && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            courierPartners: form.courierPartners.filter((p) => p.id !== partner.id),
                          })
                        }
                        aria-label={`Remove ${partner.name}`}
                        className="p-1 text-[#8A8074] hover:text-[#9B3B2E] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#1F1B16]/10 pt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <label className="sm:col-span-4 block text-xs text-[#625A50]">
                Add Courier Name
                <input
                  value={newCourierName}
                  onChange={(e) => setNewCourierName(e.target.value)}
                  placeholder="e.g. Blue Dart"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <label className="sm:col-span-6 block text-xs text-[#625A50]">
                Tracking URL Template (optional)
                <input
                  value={newCourierUrl}
                  onChange={(e) => setNewCourierUrl(e.target.value)}
                  placeholder="https://example.com/track/{tracking}"
                  className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3 py-2 font-mono text-xs text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                />
              </label>
              <button
                type="button"
                onClick={addCourierPartner}
                className="sm:col-span-2 border border-[#1F1B16] bg-white px-4 py-2 text-xs font-medium text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] cursor-pointer"
              >
                Add Partner
              </button>
            </div>
          </section>

          <div className="flex items-center justify-end gap-4">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 bg-[#1F1B16] px-6 py-3.5 text-sm font-medium text-[#FAF7F2] hover:bg-[#3A3229] disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{savingSettings ? 'Saving...' : 'Save Payment, Delivery & Store Settings'}</span>
            </button>
          </div>
        </form>

        {/* Separate Admin Account Login Credentials Form */}
        <form
          onSubmit={handleUpdateCredentials}
          className="mt-8 max-w-4xl border border-[#1F1B16]/10 bg-white p-4 sm:p-6 md:p-8 space-y-4"
        >
          <div className="border-b border-[#1F1B16]/10 pb-3">
            <h2 className="font-display text-2xl text-[#1F1B16]">
              Admin Login Account (Email &amp; Password)
            </h2>
            <p className="mt-1 text-xs text-[#625A50]">
              {envManagedAuth
                ? 'Login credentials are currently controlled by server environment variables (ADMIN_EMAIL / ADMIN_PASSCODE).'
                : `Signed in as ${adminEmail}. Update your email ID or password anytime below.`}
            </p>
          </div>
          {!envManagedAuth && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block text-xs text-[#625A50]">
                  Current Password *
                  <input
                    type="password"
                    required
                    value={credCurrentPassword}
                    onChange={(e) => setCredCurrentPassword(e.target.value)}
                    className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                  />
                </label>
                <label className="block text-xs text-[#625A50]">
                  Admin Email ID
                  <input
                    type="email"
                    required
                    value={credNewEmail}
                    onChange={(e) => setCredNewEmail(e.target.value)}
                    className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                  />
                </label>
                <label className="block text-xs text-[#625A50]">
                  New Password (optional)
                  <input
                    type="password"
                    minLength={6}
                    value={credNewPassword}
                    onChange={(e) => setCredNewPassword(e.target.value)}
                    placeholder="Leave blank to keep"
                    className="mt-1.5 w-full border border-[#1F1B16]/20 bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F1B16] focus:border-[#8F6D38] focus:outline-none"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingCreds}
                  className="border border-[#1F1B16] bg-white px-5 py-2.5 text-xs font-medium text-[#1F1B16] hover:bg-[#1F1B16] hover:text-[#FAF7F2] disabled:opacity-60 cursor-pointer"
                >
                  {savingCreds ? 'Updating...' : 'Update Login Credentials'}
                </button>
              </div>
            </>
          )}
        </form>
        </>
      )}
    </div>
  );
}
