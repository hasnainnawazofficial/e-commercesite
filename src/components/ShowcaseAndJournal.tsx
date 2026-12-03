import { useState, type FormEvent } from 'react';
import { Check, Copy, ArrowRight } from 'lucide-react';
import { apiRequest, formatCurrency } from '../lib/api';
import type { CategoryFilter, StoreConfig, WatchProduct } from '../types/store';
import { WatchVisual } from './WatchVisual';

interface ShowcaseAndJournalProps {
  featuredProducts: WatchProduct[];
  storeConfig: StoreConfig;
  onSelectProduct: (product: WatchProduct) => void;
  onExploreCategory: (cat: CategoryFilter) => void;
}

const TESTIMONIALS = [
  {
    name: 'Julian Vance',
    role: 'Architectural Partner · Zurich',
    quote:
      'After replacing my legacy dress chronograph with the Souverain Tourbillon, timekeeping accuracy held within +1.2 seconds per day across six weeks of travel.',
  },
  {
    name: 'Claire Beaumont',
    role: 'Art Director · Paris',
    quote:
      'The Lumière Nacre arrived in an insured oak presentation case within 48 hours. Its 6.4 mm profile sits cleanly under tailored silk cuffs.',
  },
  {
    name: 'Devon Takahashi',
    role: 'Marine Surveyor · Tokyo',
    quote:
      'Three months of salt-water field inspections with the Aquaticus Abyss 300M—zero bezel play, crisp BGW9 lume, and rock-solid bracelet micro-adjustment.',
  },
];

export function ShowcaseAndJournal({
  featuredProducts,
  storeConfig,
  onSelectProduct,
  onExploreCategory,
}: ShowcaseAndJournalProps) {
  const [copied, setCopied] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<{
    type: 'idle' | 'loading' | 'success' | 'error';
    message: string;
  }>({ type: 'idle', message: '' });

  const spotlight = featuredProducts[0];
  const secondary = featuredProducts.slice(1, 3);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(storeConfig.promoCode).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    setNewsletterStatus({ type: 'loading', message: '' });
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      setNewsletterStatus({ type: 'success', message: res.message });
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Subscription failed',
      });
    }
  };

  return (
    <>
      {/* Special Atelier Promotion & New Arrivals Spotlight */}
      <section className="bg-[#0A0A0B] text-[#FAF9F6] py-16 lg:py-20 border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between bg-[#141416] border border-white/10 p-8 sm:p-10">
              <div>
                <p className="text-xs tracking-[0.2em] uppercase text-[#C8A253] font-medium mb-3">
                  Private Collector Privilege
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white leading-tight mb-4">
                  Season Allocation &amp; Complimentary Delivery
                </h2>
                <p className="text-sm text-zinc-300 leading-relaxed mb-6">
                  Enjoy {storeConfig.promoDiscountPercent}% off your timepiece acquisition plus
                  complimentary insured courier delivery on orders above{' '}
                  <span className="tabular-nums text-white font-medium">
                    {formatCurrency(storeConfig.freeShippingThreshold)}
                  </span>
                  .
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between bg-[#0A0A0B] border border-white/15 px-4 py-3">
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-zinc-400">
                      Privilege Code
                    </span>
                    <span className="font-mono text-base text-[#C8A253] font-medium tracking-wider">
                      {storeConfig.promoCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/10 text-white hover:bg-white/20 transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#C8A253]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onExploreCategory('New Arrivals')}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 bg-[#C8A253] text-[#0A0A0B] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#D8B464] transition-colors"
                >
                  <span>Explore New Arrivals</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {(secondary.length > 0 ? secondary : spotlight ? [spotlight] : []).map((watch) => (
                <div
                  key={watch.id}
                  className="bg-[#141416] border border-white/10 flex flex-col justify-between overflow-hidden group"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#0A0A0B]">
                    <WatchVisual
                      src={watch.imageUrl}
                      alt={watch.name}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-6 flex flex-col flex-1 justify-between">
                    <div>
                      <p className="text-xs text-[#C8A253] mb-1">
                        {watch.category} · {watch.isNewArrival ? 'New Arrival' : 'Featured'}
                      </p>
                      <h3 className="font-display text-2xl font-semibold text-white mb-2">
                        {watch.name}
                      </h3>
                      <p className="text-xs text-zinc-400 line-clamp-2 mb-4">{watch.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-white/10">
                      <span className="tabular-nums text-base font-semibold text-white">
                        {formatCurrency(watch.discountPrice ?? watch.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(watch)}
                        className="text-xs font-medium uppercase tracking-wider text-[#C8A253] hover:text-white transition-colors"
                      >
                        Inspect Piece →
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Collector Reviews & Newsletter */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7">
            <p className="text-xs tracking-[0.2em] uppercase text-[#9A7832] font-semibold mb-2">
              Verified Owners
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#0A0A0B] mb-8">
              Words from Our Collectors
            </h2>

            <div className="divide-y divide-black/10 border-y border-black/10">
              {TESTIMONIALS.map((item) => (
                <blockquote key={item.name} className="py-6">
                  <p className="text-sm sm:text-base text-zinc-800 leading-relaxed mb-3">
                    “{item.quote}”
                  </p>
                  <footer className="text-xs text-zinc-500">
                    <span className="font-semibold text-[#0A0A0B]">{item.name}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{item.role}</span>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-black/10 p-8 sm:p-10">
            <p className="text-xs tracking-[0.2em] uppercase text-[#9A7832] font-semibold mb-2">
              The Geneva Dispatch
            </p>
            <h3 className="font-display text-3xl font-semibold text-[#0A0A0B] mb-3">
              Private Releases &amp; Editions
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed mb-6">
              Receive early invitations to numbered caliber releases, private salon viewings, and
              seasonal atelier privileges.
            </p>

            <form onSubmit={handleSubscribe} className="space-y-3">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="collector@domain.com"
                className="w-full px-4 py-3 bg-[#FAF9F6] border border-black/15 text-sm text-[#0A0A0B] placeholder:text-zinc-400 focus:outline-none focus:border-[#C8A253]"
              />
              <button
                type="submit"
                disabled={newsletterStatus.type === 'loading'}
                className="w-full py-3.5 bg-[#0A0A0B] text-white text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#1C1C1F] disabled:opacity-60 transition-colors"
              >
                {newsletterStatus.type === 'loading' ? 'Registering...' : 'Join Private List'}
              </button>
            </form>

            {newsletterStatus.message && (
              <p
                className={`mt-4 text-xs ${
                  newsletterStatus.type === 'success' ? 'text-emerald-800' : 'text-red-700'
                }`}
              >
                {newsletterStatus.message}
              </p>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
