import type { ActiveView, CategoryFilter, StoreConfig } from '../types/store';

interface FooterProps {
  storeConfig: StoreConfig;
  onNavigateView: (view: ActiveView) => void;
  onQuickCategory: (category: CategoryFilter) => void;
}

export function Footer({ storeConfig, onNavigateView, onQuickCategory }: FooterProps) {
  const handleCategory = (cat: CategoryFilter) => {
    onNavigateView('store');
    onQuickCategory(cat);
    requestAnimationFrame(() => {
      document.getElementById('collection-catalog')?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  const cleanWa = storeConfig.whatsappNumber.replace(/[^0-9]/g, '');

  return (
    <footer className="bg-[#0A0A0B] text-[#FAF9F6] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5">
          <p className="font-display text-2xl font-semibold tracking-[0.14em] text-white mb-3">
            VÉRON GENÈVE
          </p>
          <p className="text-sm text-zinc-400 max-w-sm leading-relaxed mb-4">
            Rue du Rhône 42, Geneva. Crafting precision mechanical, dive, dress, and titanium
            connected timepieces backed by a five-year international warranty.
          </p>
          <p className="text-xs text-zinc-500">
            Concierge Desk ·{' '}
            <a
              href={`https://wa.me/${cleanWa}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C8A253] hover:underline"
            >
              WhatsApp {storeConfig.whatsappNumber}
            </a>
          </p>
        </div>

        <div className="md:col-span-3">
          <h4 className="text-xs uppercase tracking-[0.18em] text-zinc-400 font-semibold mb-4">
            Collections
          </h4>
          <ul className="space-y-2.5 text-sm text-zinc-300">
            <li>
              <button type="button" onClick={() => handleCategory("Men's Watches")} className="hover:text-[#C8A253] transition-colors">
                Men&apos;s Watches
              </button>
            </li>
            <li>
              <button type="button" onClick={() => handleCategory("Women's Watches")} className="hover:text-[#C8A253] transition-colors">
                Women&apos;s Watches
              </button>
            </li>
            <li>
              <button type="button" onClick={() => handleCategory('Luxury Watches')} className="hover:text-[#C8A253] transition-colors">
                Luxury Watches
              </button>
            </li>
            <li>
              <button type="button" onClick={() => handleCategory('Sports Watches')} className="hover:text-[#C8A253] transition-colors">
                Sports Watches
              </button>
            </li>
            <li>
              <button type="button" onClick={() => handleCategory('Smart Watches')} className="hover:text-[#C8A253] transition-colors">
                Smart Watches
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h4 className="text-xs uppercase tracking-[0.18em] text-zinc-400 font-semibold mb-4">
            Client Services
          </h4>
          <ul className="space-y-2.5 text-sm text-zinc-300">
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigateView('track');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#C8A253] transition-colors"
              >
                Track Your Order
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigateView('account');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#C8A253] transition-colors"
              >
                Client Account &amp; Wishlist
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigateView('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#C8A253] transition-colors"
              >
                Store Owner Admin Portal
              </button>
            </li>
            <li className="text-zinc-500 text-xs pt-2">
              Cash on Delivery &amp; Insured Global Dispatch Available
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
        <p>© {new Date().getFullYear()} Véron Genève Horology. All rights reserved.</p>
        <p>Swiss Precision · Five-Year Warranty · Insured Delivery</p>
      </div>
    </footer>
  );
}
