import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { BarChart3, Edit3, LogOut, Package, Plus, Settings, Shield, Trash2, Upload, Users } from 'lucide-react';
import { apiRequest, formatCurrency, setAuthToken } from '../lib/api';
import type {
  AdminStats,
  CustomerSummary,
  OrderRecord,
  OrderStatus,
  StoreConfig,
  UserProfile,
  WatchProduct,
} from '../types/store';
import { WatchVisual } from './WatchVisual';

interface AdminDashboardProps {
  user: UserProfile | null;
  storeConfig: StoreConfig;
  onAdminLoginSuccess: (user: UserProfile, token: string) => void;
  onLogout: () => void;
  onCatalogChanged: () => void;
  onSettingsChanged: (config: StoreConfig) => void;
}

const PRODUCT_CATEGORY_OPTIONS = [
  "Men's Watches",
  "Women's Watches",
  'Luxury Watches',
  'Sports Watches',
  'Smart Watches',
  'Casual Watches',
];

const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

interface ProductFormState {
  id: number | null;
  name: string;
  brand: string;
  category: string;
  price: string;
  discountPrice: string;
  stock: string;
  description: string;
  imageUrl: string;
  colorsText: string;
  stylesText: string;
  movement: string;
  caseDiameter: string;
  waterResistance: string;
  crystal: string;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
}

const EMPTY_FORM: ProductFormState = {
  id: null,
  name: '',
  brand: 'Véron Genève',
  category: 'Luxury Watches',
  price: '',
  discountPrice: '',
  stock: '10',
  description: '',
  imageUrl: '/src/assets/images/watch_chronograph_gold_1796303827110.jpg',
  colorsText: 'Champagne Gold:#C8A253, Obsidian Black:#18181B',
  stylesText: 'Hand-Stitched Alligator, Brushed Steel Bracelet',
  movement: 'Swiss Automatic Caliber',
  caseDiameter: '40 mm',
  waterResistance: '100 m / 10 ATM',
  crystal: 'Anti-Reflective Sapphire',
  isNewArrival: true,
  isBestSeller: false,
  isFeatured: false,
};

export function AdminDashboard({
  user,
  storeConfig,
  onAdminLoginSuccess,
  onLogout,
  onCatalogChanged,
  onSettingsChanged,
}: AdminDashboardProps) {
  const isAdmin = user?.role === 'admin';

  // Bootstrap & Auth State
  const [bootstrapLoading, setBootstrapLoading] = useState(!isAdmin);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [setupName, setSetupName] = useState('Store Director');
  const [setupEmail, setSetupEmail] = useState('director@veron-geneve.com');
  const [passcode, setPasscode] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard Tabs & Data
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'orders' | 'customers' | 'settings'>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<WatchProduct[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Product Editor State
  const [showProductForm, setShowProductForm] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);

  // Settings State
  const [shippingFee, setShippingFee] = useState(String(storeConfig.shippingFee));
  const [freeThreshold, setFreeThreshold] = useState(String(storeConfig.freeShippingThreshold));
  const [promoCode, setPromoCode] = useState(storeConfig.promoCode);
  const [promoPercent, setPromoPercent] = useState(String(storeConfig.promoDiscountPercent));
  const [whatsappNumber, setWhatsappNumber] = useState(storeConfig.whatsappNumber);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setShippingFee(String(storeConfig.shippingFee));
    setFreeThreshold(String(storeConfig.freeShippingThreshold));
    setPromoCode(storeConfig.promoCode);
    setPromoPercent(String(storeConfig.promoDiscountPercent));
    setWhatsappNumber(storeConfig.whatsappNumber);
  }, [storeConfig]);

  useEffect(() => {
    if (!isAdmin) {
      setBootstrapLoading(true);
      apiRequest<{ needsSetup: boolean }>('/api/admin/bootstrap-status')
        .then((res) => setNeedsSetup(res.needsSetup))
        .catch(() => setNeedsSetup(false))
        .finally(() => setBootstrapLoading(false));
    } else {
      void loadDashboardData();
    }
  }, [isAdmin]);

  const loadDashboardData = async () => {
    setLoadingData(true);
    try {
      const [statsRes, productsRes, ordersRes, customersRes] = await Promise.all([
        apiRequest<AdminStats>('/api/admin/stats'),
        apiRequest<{ products: WatchProduct[] }>('/api/admin/products'),
        apiRequest<{ orders: OrderRecord[] }>('/api/admin/orders'),
        apiRequest<{ customers: CustomerSummary[] }>('/api/admin/customers'),
      ]);
      setStats(statsRes);
      setProducts(productsRes.products);
      setOrders(ordersRes.orders);
      setCustomers(customersRes.customers);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Unable to load admin data');
    } finally {
      setLoadingData(false);
    }
  };

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ name: setupName, email: setupEmail, passcode }),
      });
      setAuthToken(res.token);
      setPasscode('');
      onAdminLoginSuccess(res.user, res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin setup failed');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, passcode }),
      });
      setAuthToken(res.token);
      setPasscode('');
      onAdminLoginSuccess(res.user, res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid administrator credentials');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProductError(null);
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });

      const res = await apiRequest<{ url: string }>('/api/admin/upload', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64: dataUrl,
        }),
      });
      setForm((prev) => ({ ...prev, imageUrl: res.url }));
      setActionMessage('Product image uploaded.');
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const openAddForm = () => {
    setForm(EMPTY_FORM);
    setProductError(null);
    setShowProductForm(true);
  };

  const openEditForm = (product: WatchProduct) => {
    setForm({
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      price: String(product.price),
      discountPrice: product.discountPrice !== null ? String(product.discountPrice) : '',
      stock: String(product.stock),
      description: product.description,
      imageUrl: product.imageUrl,
      colorsText: product.colors.map((c) => `${c.name}:${c.hex}`).join(', '),
      stylesText: product.styles.join(', '),
      movement: product.specs.Movement || '',
      caseDiameter: product.specs['Case Diameter'] || '',
      waterResistance: product.specs['Water Resistance'] || '',
      crystal: product.specs.Crystal || '',
      isNewArrival: product.isNewArrival,
      isBestSeller: product.isBestSeller,
      isFeatured: product.isFeatured,
    });
    setProductError(null);
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductError(null);
    setSavingProduct(true);

    const parsedColors = form.colorsText
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const [name, hex] = entry.split(':').map((s) => s.trim());
        return { name: name || 'Classic', hex: hex || '#C8A253' };
      });

    const parsedStyles = form.stylesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: form.name,
      brand: form.brand,
      category: form.category,
      price: Number(form.price),
      discountPrice: form.discountPrice.trim() ? Number(form.discountPrice) : null,
      stock: Number(form.stock),
      description: form.description,
      imageUrl: form.imageUrl,
      colors: parsedColors,
      styles: parsedStyles,
      specs: {
        Movement: form.movement || 'Swiss Automatic',
        'Case Diameter': form.caseDiameter || '40 mm',
        'Water Resistance': form.waterResistance || '50 m',
        Crystal: form.crystal || 'Sapphire',
      },
      isNewArrival: form.isNewArrival,
      isBestSeller: form.isBestSeller,
      isFeatured: form.isFeatured,
    };

    try {
      if (form.id) {
        await apiRequest(`/api/admin/products/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setActionMessage(`Updated "${form.name}".`);
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setActionMessage(`Added "${form.name}" to catalog.`);
      }
      setShowProductForm(false);
      await loadDashboardData();
      onCatalogChanged();
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Unable to save watch');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: WatchProduct) => {
    try {
      await apiRequest(`/api/admin/products/${product.id}`, { method: 'DELETE' });
      setActionMessage(`Removed "${product.name}".`);
      await loadDashboardData();
      onCatalogChanged();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to delete watch');
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: number,
    status: OrderStatus,
    paymentStatus?: 'pending' | 'paid' | 'refunded'
  ) => {
    try {
      const res = await apiRequest<{ order: OrderRecord }>(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, paymentStatus }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setActionMessage(`Order #${res.order.order_number} updated to ${status}.`);
      await loadDashboardData();
      onCatalogChanged();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to update order');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await apiRequest<StoreConfig>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          shippingFee: Number(shippingFee),
          freeShippingThreshold: Number(freeThreshold),
          promoCode,
          promoDiscountPercent: Number(promoPercent),
          whatsappNumber,
        }),
      });
      onSettingsChanged(updated);
      setActionMessage('Store delivery & promotion settings saved.');
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-black/15 p-8 shadow-sm">
          <div className="flex items-center gap-2 text-[#9A7832] text-xs uppercase tracking-[0.2em] font-semibold mb-2">
            <Shield className="w-4 h-4" />
            <span>Véron Genève Control</span>
          </div>

          {bootstrapLoading ? (
            <p className="text-sm text-zinc-500 py-4">Checking administrator status...</p>
          ) : needsSetup ? (
            <>
              <h1 className="font-display text-3xl font-semibold text-[#0A0A0B] mb-2">
                Claim Store Owner Access
              </h1>
              <p className="text-sm text-zinc-600 mb-6">
                Set your administrator credentials to unlock product inventory, image uploads, order
                fulfillment, and revenue analytics.
              </p>
              <form onSubmit={handleClaimAdmin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Director Name</label>
                  <input
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Choose Admin Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter strong administrator password"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
                {authError && <p className="text-xs text-red-700">{authError}</p>}
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-3 bg-[#0A0A0B] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#1C1C1F]"
                >
                  {authSubmitting ? 'Securing Portal...' : 'Initialize Admin Account'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="font-display text-3xl font-semibold text-[#0A0A0B] mb-2">
                Administrator Sign In
              </h1>
              <p className="text-sm text-zinc-600 mb-6">
                Enter your administrator password or passcode to manage watches, orders, and store
                settings.
              </p>
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Admin Email (Optional if using shared passcode)
                  </label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="director@veron-geneve.com"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Admin Password / Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
                {authError && <p className="text-xs text-red-700">{authError}</p>}
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-3 bg-[#0A0A0B] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#1C1C1F]"
                >
                  {authSubmitting ? 'Verifying...' : 'Access Admin Dashboard'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-black/10 pb-6 mb-8">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#9A7832] font-semibold mb-1">
            Atelier Management
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A0A0B]">
            Executive Store Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-2 text-xs font-medium border ${
              activeTab === 'overview' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 inline mr-1.5" />
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-3.5 py-2 text-xs font-medium border ${
              activeTab === 'products' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <Package className="w-3.5 h-3.5 inline mr-1.5" />
            Watches ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-3.5 py-2 text-xs font-medium border ${
              activeTab === 'orders' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('customers')}
            className={`px-3.5 py-2 text-xs font-medium border ${
              activeTab === 'customers' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <Users className="w-3.5 h-3.5 inline mr-1.5" />
            Customers ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-2 text-xs font-medium border ${
              activeTab === 'settings' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <Settings className="w-3.5 h-3.5 inline mr-1.5" />
            Settings
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50"
          >
            <LogOut className="w-3.5 h-3.5 inline mr-1.5" />
            Sign Out
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="mb-6 px-4 py-3 bg-[#0A0A0B] text-[#FAF9F6] text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button type="button" onClick={() => setActionMessage(null)} className="text-[#C8A253] underline">
            Dismiss
          </button>
        </div>
      )}

      {loadingData && !stats ? (
        <p className="text-sm text-zinc-500">Loading store telemetry...</p>
      ) : (
        <>
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && stats && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white border border-black/10 p-6">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Total Revenue</p>
                  <p className="font-display text-3xl font-semibold text-[#0A0A0B] tabular-nums">
                    {formatCurrency(stats.totalRevenue)}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                    From {stats.activeOrderCount} active orders
                  </p>
                </div>

                <div className="bg-white border border-black/10 p-6">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Total Orders</p>
                  <p className="font-display text-3xl font-semibold text-[#0A0A0B] tabular-nums">
                    {stats.totalOrders}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">Including COD &amp; online card</p>
                </div>

                <div className="bg-white border border-black/10 p-6">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Catalog Stock</p>
                  <p className="font-display text-3xl font-semibold text-[#0A0A0B] tabular-nums">
                    {stats.totalProducts}
                  </p>
                  <p className="text-xs text-[#9A7832] mt-1 tabular-nums">
                    {stats.lowStockCount} low-stock references (≤5)
                  </p>
                </div>

                <div className="bg-white border border-black/10 p-6">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Client Base</p>
                  <p className="font-display text-3xl font-semibold text-[#0A0A0B] tabular-nums">
                    {stats.totalCustomers}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                    {stats.subscribersCount} newsletter subscribers
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-black/10 p-6">
                  <h2 className="font-display text-2xl font-semibold text-[#0A0A0B] mb-4">
                    Orders by Fulfillment Status
                  </h2>
                  {stats.statusBreakdown.length === 0 ? (
                    <p className="text-sm text-zinc-500">No orders recorded yet.</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead className="border-b border-black/10 text-xs uppercase text-zinc-500 text-left">
                        <tr>
                          <th className="py-2">Status</th>
                          <th className="py-2 text-right">Orders</th>
                          <th className="py-2 text-right">Volume</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/8 tabular-nums">
                        {stats.statusBreakdown.map((row) => (
                          <tr key={row.status}>
                            <td className="py-3 font-medium">{row.status}</td>
                            <td className="py-3 text-right">{row.count}</td>
                            <td className="py-3 text-right font-semibold">{formatCurrency(row.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="bg-white border border-black/10 p-6">
                  <h2 className="font-display text-2xl font-semibold text-[#0A0A0B] mb-4">
                    Sales by Watch Category
                  </h2>
                  <table className="w-full text-sm">
                    <thead className="border-b border-black/10 text-xs uppercase text-zinc-500 text-left">
                      <tr>
                        <th className="py-2">Category</th>
                        <th className="py-2 text-right">Line Items</th>
                        <th className="py-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 tabular-nums">
                      {stats.categoryPerformance.map((row) => (
                        <tr key={row.category}>
                          <td className="py-3 font-medium">{row.category}</td>
                          <td className="py-3 text-right">{row.unitsSold}</td>
                          <td className="py-3 text-right font-semibold">{formatCurrency(row.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="font-display text-2xl font-semibold text-[#0A0A0B]">
                  Watch Inventory &amp; Pricing
                </h2>
                <button
                  type="button"
                  onClick={openAddForm}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A0A0B] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#1C1C1F]"
                >
                  <Plus className="w-4 h-4 text-[#C8A253]" />
                  <span>Add New Watch</span>
                </button>
              </div>

              {showProductForm && (
                <form
                  onSubmit={handleSaveProduct}
                  className="bg-white border border-black/15 p-6 sm:p-8 space-y-5"
                >
                  <div className="flex items-center justify-between border-b border-black/10 pb-3">
                    <h3 className="font-display text-2xl font-semibold">
                      {form.id ? `Edit ${form.name}` : 'Add New Luxury Timepiece'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowProductForm(false)}
                      className="text-xs text-zinc-500 hover:text-black underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Watch Name *</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="Calatrava Obsidian Heritage"
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Brand *</label>
                      <input
                        type="text"
                        required
                        value={form.brand}
                        onChange={(e) => setForm({ ...form, brand: e.target.value })}
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Category *</label>
                      <select
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-sm"
                      >
                        {PRODUCT_CATEGORY_OPTIONS.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Regular Price (USD) *</label>
                      <input
                        type="number"
                        required
                        min="1"
                        step="1"
                        value={form.price}
                        onChange={(e) => setForm({ ...form, price: e.target.value })}
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Discount Price (Optional)
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={form.discountPrice}
                        onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                        placeholder="Leave empty for no discount"
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Stock Quantity *</label>
                      <input
                        type="number"
                        required
                        min="0"
                        step="1"
                        value={form.stock}
                        onChange={(e) => setForm({ ...form, stock: e.target.value })}
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Description *</label>
                    <textarea
                      required
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-sm"
                    />
                  </div>

                  {/* Image Upload + URL */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-[#FAF9F6] p-4 border border-black/10">
                    <div className="md:col-span-3 aspect-[4/3] bg-[#141416] overflow-hidden">
                      <WatchVisual src={form.imageUrl} alt={form.name || 'Preview'} />
                    </div>
                    <div className="md:col-span-9 space-y-3">
                      <label className="block text-xs font-medium text-zinc-700">
                        Product Image (Upload JPEG/PNG/WebP max 3 MB or specify asset URL)
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#0A0A0B] text-white text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-[#1C1C1F]">
                          <Upload className="w-3.5 h-3.5 text-[#C8A253]" />
                          <span>{uploadingImage ? 'Uploading...' : 'Upload Image File'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={form.imageUrl}
                          onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                          placeholder="/uploads/..."
                          className="flex-1 min-w-[220px] px-3 py-2 bg-white border border-black/15 text-xs font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Colors (Name:#Hex comma-separated)
                      </label>
                      <input
                        type="text"
                        value={form.colorsText}
                        onChange={(e) => setForm({ ...form, colorsText: e.target.value })}
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Strap / Bracelet Styles (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={form.stylesText}
                        onChange={(e) => setForm({ ...form, stylesText: e.target.value })}
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-black/15 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={form.movement}
                      onChange={(e) => setForm({ ...form, movement: e.target.value })}
                      placeholder="Movement"
                      className="px-3 py-2 bg-[#FAF9F6] border border-black/15 text-xs"
                    />
                    <input
                      type="text"
                      value={form.caseDiameter}
                      onChange={(e) => setForm({ ...form, caseDiameter: e.target.value })}
                      placeholder="Case Diameter"
                      className="px-3 py-2 bg-[#FAF9F6] border border-black/15 text-xs"
                    />
                    <input
                      type="text"
                      value={form.waterResistance}
                      onChange={(e) => setForm({ ...form, waterResistance: e.target.value })}
                      placeholder="Water Resistance"
                      className="px-3 py-2 bg-[#FAF9F6] border border-black/15 text-xs"
                    />
                    <input
                      type="text"
                      value={form.crystal}
                      onChange={(e) => setForm({ ...form, crystal: e.target.value })}
                      placeholder="Crystal"
                      className="px-3 py-2 bg-[#FAF9F6] border border-black/15 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap gap-6 text-xs font-medium text-zinc-700">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isNewArrival}
                        onChange={(e) => setForm({ ...form, isNewArrival: e.target.checked })}
                      />
                      <span>New Arrival</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isBestSeller}
                        onChange={(e) => setForm({ ...form, isBestSeller: e.target.checked })}
                      />
                      <span>Best Seller</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isFeatured}
                        onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                      />
                      <span>Featured Spotlight</span>
                    </label>
                  </div>

                  {productError && <p className="text-xs text-red-700">{productError}</p>}

                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="px-6 py-3 bg-[#C8A253] text-[#0A0A0B] text-xs font-semibold tracking-wider uppercase hover:bg-[#D8B464]"
                  >
                    {savingProduct ? 'Saving...' : form.id ? 'Save Watch Changes' : 'Create Watch'}
                  </button>
                </form>
              )}

              <div className="bg-white border border-black/10 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#FAF9F6] border-b border-black/10 text-xs uppercase text-zinc-500 text-left">
                    <tr>
                      <th className="py-3 px-4">Timepiece</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Price</th>
                      <th className="py-3 px-4 text-right">Discount</th>
                      <th className="py-3 px-4 text-right">Stock</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/8">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-9 bg-[#141416] shrink-0 overflow-hidden">
                              <WatchVisual src={p.imageUrl} alt={p.name} />
                            </div>
                            <div>
                              <p className="font-medium text-[#0A0A0B]">{p.name}</p>
                              <p className="text-xs text-zinc-500">
                                {p.isNewArrival ? 'New Arrival' : ''}
                                {p.isNewArrival && p.isBestSeller ? ' · ' : ''}
                                {p.isBestSeller ? 'Best Seller' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-zinc-600">{p.category}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-medium">
                          {formatCurrency(p.price)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#9A7832]">
                          {p.discountPrice !== null ? formatCurrency(p.discountPrice) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <span className={p.stock <= 5 ? 'text-red-700 font-semibold' : ''}>
                            {p.stock}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditForm(p)}
                              aria-label={`Edit ${p.name}`}
                              className="p-1.5 text-zinc-600 hover:text-[#0A0A0B]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              aria-label={`Delete ${p.name}`}
                              className="p-1.5 text-zinc-500 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0A0A0B]">
                Customer Orders &amp; Fulfillment
              </h2>

              {orders.length === 0 ? (
                <div className="bg-white border border-black/10 p-10 text-center text-sm text-zinc-500">
                  No customer orders have been placed yet.
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order.id} className="bg-white border border-black/10 p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/8 pb-4">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#0A0A0B]">
                          Order #{order.order_number}
                        </p>
                        <p className="text-sm text-zinc-700 mt-0.5">
                          {order.customer_name} · {order.customer_phone} · {order.customer_email}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Deliver to: {order.delivery_address}, {order.city} {order.postal_code}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="text-right tabular-nums mr-2">
                          <p className="text-base font-semibold text-[#0A0A0B]">
                            {formatCurrency(order.total_amount)}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {order.payment_method === 'cod' ? 'COD' : 'Online Card'} ·{' '}
                            <span className="capitalize">{order.payment_status}</span>
                          </p>
                        </div>

                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          aria-label={`Update status for order ${order.order_number}`}
                          className="px-3 py-2 bg-[#FAF9F6] border border-black/20 text-xs font-medium"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <select
                          value={order.payment_status}
                          onChange={(e) =>
                            handleUpdateOrderStatus(
                              order.id,
                              order.status,
                              e.target.value as 'pending' | 'paid' | 'refunded'
                            )
                          }
                          aria-label={`Update payment status for order ${order.order_number}`}
                          className="px-3 py-2 bg-[#FAF9F6] border border-black/20 text-xs font-medium capitalize"
                        >
                          <option value="pending">Payment: Pending</option>
                          <option value="paid">Payment: Paid</option>
                          <option value="refunded">Payment: Refunded</option>
                        </select>
                      </div>
                    </div>

                    <div className="divide-y divide-black/8 text-sm">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="py-2 flex justify-between">
                          <span>
                            {item.product_name} × {item.quantity}{' '}
                            <span className="text-xs text-zinc-500">
                              ({item.selected_color} · {item.selected_style})
                            </span>
                          </span>
                          <span className="tabular-nums font-medium">
                            {formatCurrency(item.unit_price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* CUSTOMERS TAB */}
          {activeTab === 'customers' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0A0A0B]">
                Registered Customers
              </h2>
              <div className="bg-white border border-black/10 overflow-x-auto">
                {customers.length === 0 ? (
                  <p className="p-8 text-sm text-zinc-500 text-center">
                    No registered customer accounts yet.
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-[#FAF9F6] border-b border-black/10 text-xs uppercase text-zinc-500 text-left">
                      <tr>
                        <th className="py-3 px-4">Client Name</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">City</th>
                        <th className="py-3 px-4 text-right">Orders</th>
                        <th className="py-3 px-4 text-right">Total Spend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 tabular-nums">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-medium">{c.name}</td>
                          <td className="py-3 px-4 text-zinc-600">{c.email}</td>
                          <td className="py-3 px-4 text-zinc-600">{c.phone || '—'}</td>
                          <td className="py-3 px-4 text-zinc-600">{c.city || '—'}</td>
                          <td className="py-3 px-4 text-right">{c.order_count}</td>
                          <td className="py-3 px-4 text-right font-semibold">
                            {formatCurrency(c.total_spent)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-xl bg-white border border-black/10 p-6 sm:p-8 space-y-5"
            >
              <h2 className="font-display text-2xl font-semibold text-[#0A0A0B]">
                Shipping, Promotions &amp; Concierge
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Standard Shipping Fee (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={shippingFee}
                    onChange={(e) => setShippingFee(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Free Shipping Threshold (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={freeThreshold}
                    onChange={(e) => setFreeThreshold(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Active Promo Code
                  </label>
                  <input
                    type="text"
                    required
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Promo Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="80"
                    required
                    value={promoPercent}
                    onChange={(e) => setPromoPercent(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  WhatsApp Concierge Number
                </label>
                <input
                  type="text"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-3 bg-[#0A0A0B] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#1C1C1F]"
              >
                {savingSettings ? 'Saving...' : 'Save Store Configuration'}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
