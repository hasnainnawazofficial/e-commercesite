import { useEffect, useState, type FormEvent } from 'react';
import { Heart, LogOut, Package, Search, User } from 'lucide-react';
import { apiRequest, formatCurrency, setAuthToken } from '../lib/api';
import type { OrderRecord, UserProfile, WatchProduct } from '../types/store';
import { WatchVisual } from './WatchVisual';

interface AccountViewProps {
  initialTab: 'account' | 'track';
  user: UserProfile | null;
  allProducts: WatchProduct[];
  wishlistIds: number[];
  prefillTrack: { orderNumber: string; email: string } | null;
  onAuthSuccess: (user: UserProfile, token: string) => void;
  onLogout: () => void;
  onProfileUpdated: (user: UserProfile) => void;
  onToggleWishlist: (productId: number) => void;
  onSelectProduct: (product: WatchProduct) => void;
  onQuickAdd: (product: WatchProduct) => void;
}

const TRACKING_STEPS = ['Pending', 'Confirmed', 'Shipped', 'Delivered'] as const;

function OrderProgressBar({ status }: { status: OrderRecord['status'] }) {
  if (status === 'Cancelled') {
    return (
      <div className="py-2 px-3 bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
        Status: Cancelled — Stock restored &amp; order closed.
      </div>
    );
  }
  const activeIndex = TRACKING_STEPS.indexOf(status as (typeof TRACKING_STEPS)[number]);
  return (
    <div className="grid grid-cols-4 gap-2 pt-2">
      {TRACKING_STEPS.map((step, idx) => {
        const completed = idx <= activeIndex;
        return (
          <div key={step} className="space-y-1.5">
            <div className={`h-1.5 ${completed ? 'bg-[#C8A253]' : 'bg-zinc-200'}`} />
            <p className={`text-[11px] font-medium ${completed ? 'text-[#0A0A0B]' : 'text-zinc-400'}`}>
              {step}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function AccountView({
  initialTab,
  user,
  allProducts,
  wishlistIds,
  prefillTrack,
  onAuthSuccess,
  onLogout,
  onProfileUpdated,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
}: AccountViewProps) {
  const [section, setSection] = useState<'account' | 'orders' | 'wishlist' | 'track'>(
    initialTab === 'track' ? 'track' : 'account'
  );
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Auth fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Profile fields
  const [profName, setProfName] = useState(user?.name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [profAddress, setProfAddress] = useState(user?.address || '');
  const [profCity, setProfCity] = useState(user?.city || '');
  const [profPostal, setProfPostal] = useState(user?.postalCode || '');
  const [profMessage, setProfMessage] = useState<string | null>(null);

  // Order history
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Public Order Tracker
  const [trackOrderNumber, setTrackOrderNumber] = useState(prefillTrack?.orderNumber || '');
  const [trackEmail, setTrackEmail] = useState(prefillTrack?.email || '');
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);

  useEffect(() => {
    setSection(initialTab === 'track' ? 'track' : 'account');
  }, [initialTab]);

  useEffect(() => {
    if (prefillTrack) {
      setTrackOrderNumber(prefillTrack.orderNumber);
      setTrackEmail(prefillTrack.email);
      setSection('track');
      void lookupOrder(prefillTrack.orderNumber, prefillTrack.email);
    }
  }, [prefillTrack]);

  useEffect(() => {
    if (user) {
      setProfName(user.name);
      setProfPhone(user.phone);
      setProfAddress(user.address);
      setProfCity(user.city);
      setProfPostal(user.postalCode);
      setLoadingOrders(true);
      apiRequest<{ orders: OrderRecord[] }>('/api/orders/my')
        .then((res) => setMyOrders(res.orders || []))
        .catch(() => setMyOrders([]))
        .finally(() => setLoadingOrders(false));
    } else {
      setMyOrders([]);
    }
  }, [user]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'register') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, phone, password }),
        });
        setAuthToken(res.token);
        onAuthSuccess(res.user, res.token);
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onAuthSuccess(res.user, res.token);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfMessage(null);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: profName,
          phone: profPhone,
          address: profAddress,
          city: profCity,
          postalCode: profPostal,
        }),
      });
      onProfileUpdated(res.user);
      setProfMessage('Client profile updated.');
    } catch (err) {
      setProfMessage(err instanceof Error ? err.message : 'Failed to update profile');
    }
  };

  const lookupOrder = async (orderNumber: string, lookupEmail: string) => {
    setTrackError(null);
    setTrackedOrder(null);
    setTrackLoading(true);
    try {
      const params = new URLSearchParams({ orderNumber, email: lookupEmail });
      const res = await apiRequest<{ order: OrderRecord }>(`/api/orders/track?${params.toString()}`);
      setTrackedOrder(res.order);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Order not found');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookupOrder(trackOrderNumber, trackEmail);
  };

  const savedProducts = allProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-black/10 pb-6 mb-8">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#9A7832] font-semibold mb-1">
            Client Salon
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A0A0B]">
            {user ? `Welcome, ${user.name}` : 'Account & Order Tracking'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('account')}
            className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
              section === 'account' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <User className="w-3.5 h-3.5 inline mr-1.5" />
            {user ? 'Profile' : 'Sign In / Register'}
          </button>
          <button
            type="button"
            onClick={() => setSection('orders')}
            className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
              section === 'orders' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <Package className="w-3.5 h-3.5 inline mr-1.5" />
            Order History
          </button>
          <button
            type="button"
            onClick={() => setSection('wishlist')}
            className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
              section === 'wishlist' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <Heart className="w-3.5 h-3.5 inline mr-1.5" />
            Wishlist ({savedProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('track')}
            className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
              section === 'track' ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]' : 'bg-white border-black/15'
            }`}
          >
            <Search className="w-3.5 h-3.5 inline mr-1.5" />
            Track Order
          </button>
          {user && (
            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 inline mr-1.5" />
              Sign Out
            </button>
          )}
        </div>
      </div>

      {section === 'account' && (
        <div className="max-w-xl bg-white border border-black/10 p-6 sm:p-8">
          {!user ? (
            <>
              <div className="flex border-b border-black/10 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`pb-3 pr-6 text-sm font-medium border-b-2 transition-colors ${
                    authMode === 'login' ? 'border-[#C8A253] text-[#0A0A0B]' : 'border-transparent text-zinc-500'
                  }`}
                >
                  Client Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`pb-3 px-6 text-sm font-medium border-b-2 transition-colors ${
                    authMode === 'register' ? 'border-[#C8A253] text-[#0A0A0B]' : 'border-transparent text-zinc-500'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Clara Moreau"
                        className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Phone Number</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+41 22 555 0140"
                        className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@domain.com"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                  />
                </div>

                {authError && <p className="text-xs text-red-700">{authError}</p>}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 bg-[#0A0A0B] text-white text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#1C1C1F] disabled:opacity-60"
                >
                  {authLoading
                    ? 'Authenticating...'
                    : authMode === 'login'
                      ? 'Sign In'
                      : 'Create Client Account'}
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0A0A0B] mb-2">
                Personal Details &amp; Default Delivery
              </h2>
              <p className="text-xs text-zinc-500 mb-4">Email: {user.email}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Delivery Address</label>
                <input
                  type="text"
                  value={profAddress}
                  onChange={(e) => setProfAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">City</label>
                  <input
                    type="text"
                    value={profCity}
                    onChange={(e) => setProfCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Postal Code</label>
                  <input
                    type="text"
                    value={profPostal}
                    onChange={(e) => setProfPostal(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
                  />
                </div>
              </div>

              {profMessage && <p className="text-xs text-emerald-800">{profMessage}</p>}

              <button
                type="submit"
                className="px-6 py-3 bg-[#0A0A0B] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#1C1C1F]"
              >
                Save Profile
              </button>
            </form>
          )}
        </div>
      )}

      {section === 'orders' && (
        <div className="space-y-6">
          {!user ? (
            <div className="bg-white border border-black/10 p-8 text-center">
              <p className="font-display text-2xl mb-2">Sign in to view your order history</p>
              <p className="text-sm text-zinc-600 mb-4">
                Placed an order as a guest? Use the Track Order tab with your Order Number and Email.
              </p>
              <button
                type="button"
                onClick={() => setSection('track')}
                className="px-5 py-2.5 bg-[#0A0A0B] text-white text-xs font-semibold uppercase tracking-wider"
              >
                Track Guest Order
              </button>
            </div>
          ) : loadingOrders ? (
            <p className="text-sm text-zinc-500">Loading your acquisitions...</p>
          ) : myOrders.length === 0 ? (
            <div className="bg-white border border-black/10 p-8 text-center">
              <p className="font-display text-2xl mb-1">No orders placed yet</p>
              <p className="text-sm text-zinc-500">Your completed timepiece orders will appear here.</p>
            </div>
          ) : (
            myOrders.map((order) => (
              <div key={order.id} className="bg-white border border-black/10 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4">
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#0A0A0B]">
                      Order #{order.order_number}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Placed {new Date(order.created_at).toLocaleDateString()} ·{' '}
                      {order.payment_method === 'cod' ? 'Cash on Delivery' : 'Online Card'}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-base font-semibold text-[#0A0A0B]">
                      {formatCurrency(order.total_amount)}
                    </p>
                    <p className="text-xs text-[#9A7832] font-medium">{order.status}</p>
                  </div>
                </div>

                <OrderProgressBar status={order.status} />

                <div className="divide-y divide-black/8 pt-2">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="py-2 flex justify-between text-sm">
                      <span>
                        {item.product_name} × {item.quantity}{' '}
                        <span className="text-xs text-zinc-500">({item.selected_color})</span>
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

      {section === 'wishlist' && (
        <div>
          {savedProducts.length === 0 ? (
            <div className="bg-white border border-black/10 p-10 text-center">
              <p className="font-display text-2xl mb-2">Your wishlist is empty</p>
              <p className="text-sm text-zinc-500">
                Tap the heart icon on any watch to save it to your personal collection list.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedProducts.map((watch) => (
                <div key={watch.id} className="bg-white border border-black/10 flex flex-col">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(watch)}
                    className="aspect-[4/3] bg-[#141416] overflow-hidden"
                  >
                    <WatchVisual src={watch.imageUrl} alt={watch.name} />
                  </button>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs text-zinc-500 mb-1">{watch.category}</p>
                      <h3 className="font-display text-xl font-semibold text-[#0A0A0B]">
                        {watch.name}
                      </h3>
                      <p className="text-sm font-semibold tabular-nums mt-1 mb-4">
                        {formatCurrency(watch.discountPrice ?? watch.price)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={watch.stock <= 0}
                        onClick={() => onQuickAdd(watch)}
                        className="flex-1 py-2.5 bg-[#0A0A0B] text-white text-xs font-medium uppercase tracking-wider disabled:bg-zinc-300"
                      >
                        Add to Bag
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(watch.id)}
                        className="px-3 py-2.5 border border-black/15 text-xs text-zinc-600 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'track' && (
        <div className="max-w-2xl bg-white border border-black/10 p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0A0A0B] mb-1">
              Track Your Delivery
            </h2>
            <p className="text-sm text-zinc-600">
              Enter your Véron Genève order reference (e.g. VG-1042) and the email used at checkout.
            </p>
          </div>

          <form onSubmit={handleTrackSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={trackOrderNumber}
              onChange={(e) => setTrackOrderNumber(e.target.value)}
              placeholder="Order # (e.g. VG-1042)"
              className="sm:col-span-5 px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm uppercase font-mono"
            />
            <input
              type="email"
              required
              value={trackEmail}
              onChange={(e) => setTrackEmail(e.target.value)}
              placeholder="Checkout Email"
              className="sm:col-span-5 px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 text-sm"
            />
            <button
              type="submit"
              disabled={trackLoading}
              className="sm:col-span-2 py-2.5 bg-[#0A0A0B] text-white text-xs font-semibold uppercase tracking-wider"
            >
              {trackLoading ? '...' : 'Track'}
            </button>
          </form>

          {trackError && <p className="text-xs text-red-700">{trackError}</p>}

          {trackedOrder && (
            <div className="border-t border-black/10 pt-6 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-mono text-sm font-semibold">Order #{trackedOrder.order_number}</p>
                  <p className="text-xs text-zinc-500">
                    {trackedOrder.customer_name} · {trackedOrder.delivery_address}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">
                  {formatCurrency(trackedOrder.total_amount)}
                </span>
              </div>

              <OrderProgressBar status={trackedOrder.status} />

              <div className="divide-y divide-black/8 pt-2">
                {trackedOrder.items.map((item, idx) => (
                  <div key={idx} className="py-2 flex justify-between text-sm">
                    <span>
                      {item.product_name} × {item.quantity}
                    </span>
                    <span className="tabular-nums">{formatCurrency(item.unit_price * item.quantity)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
