import { ArrowRight } from 'lucide-react';
import type { CategoryFilter } from '../types/store';

interface HeroSectionProps {
  onShopNow: () => void;
  onExploreCategory: (category: CategoryFilter) => void;
}

export function HeroSection({ onShopNow, onExploreCategory }: HeroSectionProps) {
  return (
    <section className="relative bg-[#0A0A0B] text-[#FAF9F6] overflow-hidden">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[540px] lg:min-h-[620px]">
        <div className="lg:col-span-6 px-6 sm:px-10 lg:px-12 py-14 lg:py-20 flex flex-col justify-center relative z-10">
          <p className="text-xs tracking-[0.22em] uppercase text-[#C8A253] font-medium mb-4">
            Geneva Manufacture · Calibers Since 1924
          </p>
          <h1
            className="font-display font-semibold tracking-tight text-white leading-[1.06] mb-5"
            style={{ fontSize: 'clamp(2.4rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
          >
            TIMELESS STYLE. PERFECT PRECISION.
          </h1>
          <p className="text-base sm:text-lg text-zinc-300 max-w-xl leading-relaxed mb-8">
            Discover watches that define your personality. Hand-finished automatic chronographs,
            ultra-thin dress pieces, and titanium instruments crafted for lifelong wear.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onShopNow}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#C8A253] text-[#0A0A0B] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#D8B464] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <span>Shop Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onExploreCategory('Luxury Watches')}
              className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/25 text-white text-xs font-semibold tracking-[0.16em] uppercase hover:border-[#C8A253] hover:text-[#C8A253] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              Explore Collection
            </button>
          </div>

          <div className="mt-12 pt-8 border-t border-white/10 grid grid-cols-3 gap-6 max-w-lg">
            <div>
              <p className="font-display text-2xl text-white tabular-nums">5 Years</p>
              <p className="text-xs text-zinc-400 mt-1">Swiss Atelier Warranty</p>
            </div>
            <div>
              <p className="font-display text-2xl text-white tabular-nums">COSC</p>
              <p className="text-xs text-zinc-400 mt-1">Chronometer Regulated</p>
            </div>
            <div>
              <p className="font-display text-2xl text-white tabular-nums">48 Hours</p>
              <p className="text-xs text-zinc-400 mt-1">Insured Express Dispatch</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-full">
          <img
            src="/src/assets/images/hero_luxury_watch_1796303827239.jpg"
            alt="Véron Genève Souverain Tourbillon Skeleton luxury timepiece on obsidian slate"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-transparent to-[#0A0A0B]/20 lg:bg-gradient-to-r lg:from-[#0A0A0B] lg:via-[#0A0A0B]/25 lg:to-transparent" />
        </div>
      </div>
    </section>
  );
}
