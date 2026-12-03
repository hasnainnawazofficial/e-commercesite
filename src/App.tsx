import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CheckoutModal } from './components/CheckoutModal';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ShowcaseAndJournal } from './components/ShowcaseAndJournal';
import { WhatsAppConcierge } from './components/WhatsAppConcierge';
import { apiRequest, setAuthToken } from './lib/api';
import type {
  ActiveView,
  CartItem,
  CategoryFilter,
  OrderRecord,
  SortOption,
  StoreConfig,
  UserProfile,
  WatchProduct,
} from './types/store';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('store');
  const [storeConfig, setStoreConfig] = useState<StoreConfig>({
    shippingFee: 35,
    freeShippingThreshold: 1500,
    promoCode: 'VERON10',
    promoDiscountPercent: 10,
    whatsappNumber: '+41225550199',
  });

  // Catalog state
  const [allProducts, setAllProducts] = useState<WatchProduct[]>([]);
  const [products, setProducts] = useState<WatchProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');
  const [priceRange, setPriceRange] = useState<'all' | 'under2000' | '2000to5000' | 'over5000'>('all');
  const [sortOption, setSortOption] = useState<SortOption>('popular');

  // Detail, Cart, Checkout & Toast
  const [selectedProduct, setSelectedProduct] = useState<WatchProduct | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountPercent: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // User & Wishlist
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [prefillTrack, setPrefillTrack] = useState<{ orderNumber: string; email: string } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3000);
  };

  const fetchStoreConfig = useCallback(async () => {
    try {
      const cfg = await apiRequest<StoreConfig>('/api/store-config');
      setStoreConfig(cfg);
    } catch {
      // keep defaults
    }
  }, []);

  const fetchAllProducts = useCallback(async () => {
    try {
      const res = await apiRequest<{ products: WatchProduct[] }>('/api/products');
      setAllProducts(res.products);
    } catch {
      // handled in main catalog load
    }
  }, []);

  const fetchFilteredProducts = useCallback(async () => {
    setLoadingProducts(true);
    setCatalogError(null);
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (selectedCategory !== 'All') params.set('category', selectedCategory);
    if (priceRange === 'under2000') params.set('maxPrice', '1999');
    if (priceRange === '2000to5000') {
      params.set('minPrice', '2000');
      params.set('maxPrice', '5000');
    }
    if (priceRange === 'over5000') params.set('minPrice', '5001');
    params.set('sort', sortOption);

    try {
      const res = await apiRequest<{ products: WatchProduct[] }>(`/api/products?${params.toString()}`);
      setProducts(res.products);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load watch catalog');
    } finally {
      setLoadingProducts(false);
    }
  }, [searchQuery, selectedCategory, priceRange, sortOption]);

  useEffect(() => {
    void fetchStoreConfig();
    void fetchAllProducts();
  }, [fetchStoreConfig, fetchAllProducts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchFilteredProducts();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchFilteredProducts]);

  const handleAuthSuccess = async (loggedInUser: UserProfile, token: string) => {
    setAuthToken(token);
    setUser(loggedInUser);
    if (loggedInUser.role === 'customer') {
      try {
        const res = await apiRequest<{ productIds: number[] }>('/api/wishlist');
        setWishlistIds((prev) => Array.from(new Set([...prev, ...res.productIds])));
      } catch {
        // keep current wishlist
      }
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setWishlistIds([]);
    showToast('Signed out of your session.');
  };

  const addItemToCart = (
    product: WatchProduct,
    color?: string,
    style?: string,
    quantity = 1,
    openDrawer = true
  ) => {
    if (product.stock <= 0) return;
    const chosenColor = color || product.colors[0]?.name || 'Standard';
    const chosenStyle = style || product.styles[0] || 'Standard';
    const key = `${product.id}__${chosenColor}__${chosenStyle}`;

    setCartItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i));
      }
      return [
        ...prev,
        {
          key,
          product,
          selectedColor: chosenColor,
          selectedStyle: chosenStyle,
          quantity: Math.min(product.stock, quantity),
        },
      ];
    });

    if (openDrawer) {
      setCartOpen(true);
    }
    showToast(`${product.name} added to your bag.`);
  };

  const handleBuyNow = (product: WatchProduct, color: string, style: string, quantity: number) => {
    addItemToCart(product, color, style, quantity, false);
    setSelectedProduct(null);
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleUpdateCartQty = (key: string, quantity: number) => {
    if (quantity <= 0) {
      setCartItems((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) =>
        i.key === key ? { ...i, quantity: Math.min(i.product.stock, quantity) } : i
      )
    );
  };

  const handleToggleWishlist = async (productId: number) => {
    const alreadySaved = wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      alreadySaved ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    showToast(alreadySaved ? 'Removed from wishlist.' : 'Saved to wishlist.');

    if (user) {
      try {
        await apiRequest(`/api/wishlist/${productId}`, {
          method: alreadySaved ? 'DELETE' : 'POST',
        });
      } catch {
        // non-blocking
      }
    }
  };

  const handleOrderSuccess = (_order: OrderRecord) => {
    setCartItems([]);
    setAppliedPromo(null);
    void fetchAllProducts();
    void fetchFilteredProducts();
  };

  const featuredProducts = useMemo(
    () => allProducts.filter((p) => p.isFeatured || p.isNewArrival).slice(0, 4),
    [allProducts]
  );

  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#0A0A0B]">
      <Navbar
        activeView={activeView}
        cartCount={totalBagCount}
        storeConfig={storeConfig}
        onNavigateView={setActiveView}
        onQuickCategory={(cat) => setSelectedCategory(cat)}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'store' && (
          <>
            <HeroSection
              onShopNow={() => {
                document.getElementById('collection-catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
              onExploreCategory={(cat) => {
                setSelectedCategory(cat);
                document.getElementById('collection-catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            <CatalogSection
              products={products}
              loading={loadingProducts}
              error={catalogError}
              searchQuery={searchQuery}
              selectedCategory={selectedCategory}
              priceRange={priceRange}
              sortOption={sortOption}
              wishlistIds={wishlistIds}
              onSearchChange={setSearchQuery}
              onCategoryChange={setSelectedCategory}
              onPriceRangeChange={setPriceRange}
              onSortChange={setSortOption}
              onSelectProduct={setSelectedProduct}
              onQuickAdd={(p) => addItemToCart(p)}
              onToggleWishlist={handleToggleWishlist}
              onResetFilters={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setPriceRange('all');
                setSortOption('popular');
              }}
            />

            <ShowcaseAndJournal
              featuredProducts={featuredProducts}
              storeConfig={storeConfig}
              onSelectProduct={setSelectedProduct}
              onExploreCategory={(cat) => {
                setSelectedCategory(cat);
                document.getElementById('collection-catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />
          </>
        )}

        {(activeView === 'account' || activeView === 'track') && (
          <AccountView
            initialTab={activeView === 'track' ? 'track' : 'account'}
            user={user}
            allProducts={allProducts}
            wishlistIds={wishlistIds}
            prefillTrack={prefillTrack}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleLogout}
            onProfileUpdated={setUser}
            onToggleWishlist={handleToggleWishlist}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(p) => addItemToCart(p)}
          />
        )}

        {activeView === 'admin' && (
          <AdminDashboard
            user={user}
            storeConfig={storeConfig}
            onAdminLoginSuccess={handleAuthSuccess}
            onLogout={handleLogout}
            onCatalogChanged={() => {
              void fetchAllProducts();
              void fetchFilteredProducts();
            }}
            onSettingsChanged={setStoreConfig}
          />
        )}
      </main>

      <Footer
        storeConfig={storeConfig}
        onNavigateView={setActiveView}
        onQuickCategory={setSelectedCategory}
      />

      <WhatsAppConcierge whatsappNumber={storeConfig.whatsappNumber} />

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          isWishlisted={wishlistIds.includes(selectedProduct.id)}
          user={user}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={(p, c, s, q) => addItemToCart(p, c, s, q, true)}
          onBuyNow={handleBuyNow}
          onToggleWishlist={handleToggleWishlist}
          onReviewAdded={() => {
            void fetchAllProducts();
            void fetchFilteredProducts();
          }}
        />
      )}

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        storeConfig={storeConfig}
        appliedPromo={appliedPromo}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={(key) => setCartItems((prev) => prev.filter((i) => i.key !== key))}
        onApplyPromo={setAppliedPromo}
        onProceedCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cartItems}
        user={user}
        storeConfig={storeConfig}
        appliedPromo={appliedPromo}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={handleOrderSuccess}
        onGoToTrackOrder={(orderNumber, email) => {
          setPrefillTrack({ orderNumber, email });
          setActiveView('track');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 bg-[#0A0A0B] text-[#FAF9F6] border border-[#C8A253]/50 px-4 py-2.5 text-xs shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
