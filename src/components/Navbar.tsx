import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import type { ActiveView, CategoryFilter, StoreConfig } from '../types/store';
import { formatCurrency } from '../lib/api';

interface NavbarProps {
  activeView: ActiveView;
  cartCount: number;
  storeConfig: StoreConfig;
  onNavigateView: (view: ActiveView) => void;
  onQuickCategory: (category: CategoryFilter) => void;
  onOpenCart: () => void;
}

export function Navbar({
  activeView,
  cartCount,
  storeConfig,
  onNavigateView,
  onQuickCategory,
  onOpenCart,
}: NavbarProps) {
  const [showPromo, setShowPromo] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavCollection = (cat: CategoryFilter) => {
    setMobileOpen(false);
    onNavigateView('store');
    onQuickCategory(cat);
    requestAnimationFrame(() => {
      document.getElementById('collection-catalog')?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  const handleSwitchView = (view: ActiveView) => {
    setMobileOpen(false);
    onNavigateView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="sticky top-0 z-40">
      {showPromo && (
        <div className="bg-[#0A0A0B] text-[#FAF9F6] border-b border-white/10 h-9 px-4 flex items-center justify-center relative text-xs tracking-wide">
          <p className="truncate pr-8 text-center">
            Complimentary insured delivery over {formatCurrency(storeConfig.freeShippingThreshold)} · Use code{' '}
            <span className="text-[#C8A253] font-medium">{storeConfig.promoCode}</span> for{' '}
            {storeConfig.promoDiscountPercent}% off
          </p>
          <button
            type="button"
            onClick={() => setShowPromo(false)}
            aria-label="Dismiss promotional announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#FAF9F6]/95 backdrop-blur-md border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSwitchView('store')}
            className="font-display text-2xl font-semibold tracking-[0.14em] text-[#0A0A0B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8A253]"
          >
            VÉRON GENÈVE
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
          >
            <button
              type="button"
              onClick={() => handleNavCollection('All')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'store'
                  ? 'border-[#C8A253] text-[#0A0A0B]'
                  : 'border-transparent hover:text-[#0A0A0B] hover:border-zinc-300'
              }`}
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() => handleNavCollection('New Arrivals')}
              className="whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:text-[#0A0A0B] hover:border-zinc-300 transition-colors"
            >
              New Arrivals
            </button>
            <button
              type="button"
              onClick={() => handleNavCollection('Best Sellers')}
              className="whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:text-[#0A0A0B] hover:border-zinc-300 transition-colors"
            >
              Best Sellers
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('account')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'account' || activeView === 'track'
                  ? 'border-[#C8A253] text-[#0A0A0B]'
                  : 'border-transparent hover:text-[#0A0A0B] hover:border-zinc-300'
              }`}
            >
              Account
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('admin')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'admin'
                  ? 'border-[#C8A253] text-[#0A0A0B]'
                  : 'border-transparent hover:text-[#0A0A0B] hover:border-zinc-300'
              }`}
            >
              Admin
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0A0A0B] text-[#FAF9F6] text-xs font-medium tracking-wider uppercase hover:bg-[#1C1C1F] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <ShoppingBag className="w-4 h-4 text-[#C8A253]" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle mobile navigation"
              className="md:hidden p-2.5 text-[#0A0A0B] hover:bg-black/5 transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-[#FAF9F6] border-t border-black/10 px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => handleNavCollection('All')}
              className="block w-full text-left py-2.5 px-2 text-sm font-medium text-[#0A0A0B] hover:bg-black/5"
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() => handleNavCollection('New Arrivals')}
              className="block w-full text-left py-2.5 px-2 text-sm font-medium text-[#0A0A0B] hover:bg-black/5"
            >
              New Arrivals
            </button>
            <button
              type="button"
              onClick={() => handleNavCollection('Best Sellers')}
              className="block w-full text-left py-2.5 px-2 text-sm font-medium text-[#0A0A0B] hover:bg-black/5"
            >
              Best Sellers
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('track')}
              className="block w-full text-left py-2.5 px-2 text-sm font-medium text-[#0A0A0B] hover:bg-black/5"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('account')}
              className="block w-full text-left py-2.5 px-2 text-sm font-medium text-[#0A0A0B] hover:bg-black/5"
            >
              Account & Wishlist
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('admin')}
              className="block w-full text-left py-2.5 px-2 text-sm font-medium text-[#0A0A0B] hover:bg-black/5"
            >
              Admin Dashboard
            </button>
          </div>
        )}
      </header>
    </div>
  );
}
