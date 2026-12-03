import { Heart, Search, SlidersHorizontal, Star } from 'lucide-react';
import type { CategoryFilter, SortOption, WatchProduct } from '../types/store';
import { WATCH_CATEGORIES } from '../types/store';
import { formatCurrency } from '../lib/api';
import { WatchVisual } from './WatchVisual';

interface CatalogSectionProps {
  products: WatchProduct[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  selectedCategory: CategoryFilter;
  priceRange: 'all' | 'under2000' | '2000to5000' | 'over5000';
  sortOption: SortOption;
  wishlistIds: number[];
  onSearchChange: (q: string) => void;
  onCategoryChange: (cat: CategoryFilter) => void;
  onPriceRangeChange: (range: 'all' | 'under2000' | '2000to5000' | 'over5000') => void;
  onSortChange: (sort: SortOption) => void;
  onSelectProduct: (product: WatchProduct) => void;
  onQuickAdd: (product: WatchProduct) => void;
  onToggleWishlist: (productId: number) => void;
  onResetFilters: () => void;
}

export function CatalogSection({
  products,
  loading,
  error,
  searchQuery,
  selectedCategory,
  priceRange,
  sortOption,
  wishlistIds,
  onSearchChange,
  onCategoryChange,
  onPriceRangeChange,
  onSortChange,
  onSelectProduct,
  onQuickAdd,
  onToggleWishlist,
  onResetFilters,
}: CatalogSectionProps) {
  return (
    <section id="collection-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#9A7832] font-semibold mb-2">
            Horological Archive
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A0A0B] tracking-tight">
            Curated Timepieces
          </h2>
        </div>
        <p className="text-sm text-zinc-600 max-w-md">
          Filter across mechanical dress watches, certified divers, smart titanium editions, and
          limited tourbillons.
        </p>
      </div>

      {/* Category Filter Tabs */}
      <div className="border-y border-black/10 py-3 mb-6 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          {WATCH_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onCategoryChange(category)}
                className={`px-3.5 py-2 text-xs font-medium tracking-wide whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                  active
                    ? 'bg-[#0A0A0B] text-[#FAF9F6]'
                    : 'text-zinc-600 hover:text-[#0A0A0B] hover:bg-black/5'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search, Price Filter, and Sort Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-10 items-center">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by watch name, caliber, or style..."
            aria-label="Search watches"
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-black/15 text-sm text-[#0A0A0B] placeholder:text-zinc-400 focus:outline-none focus:border-[#C8A253]"
          />
        </div>

        <div className="md:col-span-4 flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-zinc-500 shrink-0" />
          <select
            value={priceRange}
            onChange={(e) =>
              onPriceRangeChange(e.target.value as 'all' | 'under2000' | '2000to5000' | 'over5000')
            }
            aria-label="Filter by price range"
            className="w-full py-2.5 px-3 bg-white border border-black/15 text-sm text-[#0A0A0B] focus:outline-none focus:border-[#C8A253]"
          >
            <option value="all">All Price Ranges</option>
            <option value="under2000">Under $2,000</option>
            <option value="2000to5000">$2,000 – $5,000</option>
            <option value="over5000">$5,000 &amp; Above</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="Sort watches"
            className="w-full py-2.5 px-3 bg-white border border-black/15 text-sm text-[#0A0A0B] focus:outline-none focus:border-[#C8A253]"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="newest">Sort: Newest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="p-6 bg-red-50 border border-red-200 text-red-800 text-sm mb-8">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="bg-white border border-black/10 animate-pulse">
              <div className="aspect-[4/3] bg-zinc-200" />
              <div className="p-6 space-y-3">
                <div className="h-3 w-28 bg-zinc-200" />
                <div className="h-5 w-48 bg-zinc-200" />
                <div className="h-4 w-24 bg-zinc-200" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white border border-black/10 p-12 text-center">
          <p className="font-display text-2xl text-[#0A0A0B] mb-2">No matching timepieces found</p>
          <p className="text-sm text-zinc-600 mb-6">
            Adjust your search term, category selection, or price ceiling to explore our full archive.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-6 py-2.5 bg-[#0A0A0B] text-white text-xs font-medium tracking-wider uppercase hover:bg-zinc-800 transition-colors"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {products.map((product) => {
            const isSaved = wishlistIds.includes(product.id);
            const activePrice = product.discountPrice ?? product.price;
            const outOfStock = product.stock <= 0;
            const tagLabel = product.isNewArrival
              ? 'New Arrival'
              : product.isBestSeller
                ? 'Best Seller'
                : 'In Stock';

            return (
              <article
                key={product.id}
                className="group bg-white border border-black/10 flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="relative aspect-[4/3] bg-[#141416] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="w-full h-full block text-left focus-visible:outline-2 focus-visible:outline-[#C8A253]"
                    aria-label={`View details for ${product.name}`}
                  >
                    <WatchVisual
                      src={product.imageUrl}
                      alt={product.name}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                    className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-black/65 text-white hover:bg-black transition-colors"
                  >
                    <Heart
                      className={`w-4 h-4 ${isSaved ? 'fill-[#C8A253] text-[#C8A253]' : 'text-white'}`}
                    />
                  </button>
                </div>

                <div className="p-6 flex flex-col flex-1">
                  {/* Unboxed clean metadata with typographic separator */}
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 mb-2">
                    <span className="truncate">
                      {product.category}
                      <span aria-hidden="true"> · </span>
                      <span className="text-[#9A7832]">{tagLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-zinc-700">
                      <Star className="w-3.5 h-3.5 fill-[#C8A253] text-[#C8A253]" />
                      {product.avgRating.toFixed(1)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-left"
                  >
                    <h3 className="font-display text-xl font-semibold text-[#0A0A0B] group-hover:text-[#9A7832] transition-colors line-clamp-1">
                      {product.name}
                    </h3>
                  </button>

                  <p className="text-xs text-zinc-500 mt-1 mb-4 line-clamp-2 leading-relaxed">
                    {product.description}
                  </p>

                  <div className="mt-auto pt-4 border-t border-black/8 flex items-center justify-between gap-3">
                    <div className="tabular-nums">
                      <span className="text-base font-semibold text-[#0A0A0B]">
                        {formatCurrency(activePrice)}
                      </span>
                      {product.discountPrice !== null && (
                        <span className="ml-2 text-xs text-zinc-400 line-through">
                          {formatCurrency(product.price)}
                        </span>
                      )}
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {outOfStock ? 'Sold Out' : `${product.stock} available`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="px-3 py-2 text-xs font-medium text-zinc-700 border border-black/15 hover:border-[#0A0A0B] hover:text-[#0A0A0B] transition-colors whitespace-nowrap"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onQuickAdd(product)}
                        className="px-3.5 py-2 text-xs font-medium bg-[#0A0A0B] text-white hover:bg-[#1C1C1F] disabled:bg-zinc-300 disabled:text-zinc-500 transition-colors whitespace-nowrap"
                      >
                        {outOfStock ? 'Sold Out' : 'Add to Bag'}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
