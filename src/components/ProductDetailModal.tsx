import { useEffect, useState, type FormEvent } from 'react';
import { Heart, Minus, Plus, ShieldCheck, Star, Truck, X } from 'lucide-react';
import { apiRequest, formatCurrency } from '../lib/api';
import type { UserProfile, WatchProduct, WatchReview } from '../types/store';
import { WatchVisual } from './WatchVisual';

interface ProductDetailModalProps {
  product: WatchProduct;
  isWishlisted: boolean;
  user: UserProfile | null;
  onClose: () => void;
  onAddToCart: (product: WatchProduct, color: string, style: string, quantity: number) => void;
  onBuyNow: (product: WatchProduct, color: string, style: string, quantity: number) => void;
  onToggleWishlist: (productId: number) => void;
  onReviewAdded: () => void;
}

export function ProductDetailModal({
  product,
  isWishlisted,
  user,
  onClose,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onReviewAdded,
}: ProductDetailModalProps) {
  const gallery = product.gallery.length > 0 ? product.gallery : [product.imageUrl];
  const [activeImage, setActiveImage] = useState(gallery[0]);
  const [selectedColor, setSelectedColor] = useState(product.colors[0]?.name || 'Standard');
  const [selectedStyle, setSelectedStyle] = useState(product.styles[0] || 'Standard');
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState<WatchReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [reviewName, setReviewName] = useState(user?.name || '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  useEffect(() => {
    setActiveImage(gallery[0]);
    setSelectedColor(product.colors[0]?.name || 'Standard');
    setSelectedStyle(product.styles[0] || 'Standard');
    setQuantity(1);
    setLoadingReviews(true);

    apiRequest<{ reviews: WatchReview[] }>(`/api/products/${product.id}`)
      .then((res) => setReviews(res.reviews || []))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product.id]);

  useEffect(() => {
    if (user?.name && !reviewName) {
      setReviewName(user.name);
    }
  }, [user?.name]);

  const activePrice = product.discountPrice ?? product.price;
  const savings = product.discountPrice !== null ? product.price - product.discountPrice : 0;
  const outOfStock = product.stock <= 0;

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setReviewSuccess(false);
    setReviewSubmitting(true);
    try {
      const res = await apiRequest<{ review: WatchReview }>(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          authorName: reviewName,
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      setReviews((prev) => [res.review, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      setReviewSuccess(true);
      onReviewAdded();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review');
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} details`}
    >
      <div className="bg-[#FAF9F6] text-[#0A0A0B] w-full max-w-6xl my-4 border border-black/15 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close watch details"
          className="sticky top-4 float-right mr-4 mt-4 z-20 w-10 h-10 bg-[#0A0A0B] text-white flex items-center justify-center hover:bg-[#1C1C1F] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Gallery */}
          <div className="lg:col-span-6 bg-[#141416] p-6 sm:p-8 flex flex-col justify-between">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A0A0B] mb-4">
              <WatchVisual src={activeImage} alt={product.name} />
            </div>

            {gallery.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {gallery.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`aspect-[4/3] overflow-hidden border transition-colors ${
                      activeImage === img ? 'border-[#C8A253]' : 'border-white/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <WatchVisual src={img} alt={`${product.name} angle ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col">
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 mb-2">
              <span>
                {product.brand} · {product.category}
              </span>
              <span className="inline-flex items-center gap-1 text-[#0A0A0B] font-medium tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#C8A253] text-[#C8A253]" />
                {product.avgRating.toFixed(1)} ({reviews.length || product.reviewCount} reviews)
              </span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A0A0B] leading-tight mb-3">
              {product.name}
            </h2>

            <div className="flex items-baseline gap-3 mb-5 tabular-nums">
              <span className="text-2xl font-semibold text-[#0A0A0B]">
                {formatCurrency(activePrice)}
              </span>
              {product.discountPrice !== null && (
                <>
                  <span className="text-base text-zinc-400 line-through">
                    {formatCurrency(product.price)}
                  </span>
                  <span className="text-xs font-medium text-[#9A7832]">
                    Save {formatCurrency(savings)}
                  </span>
                </>
              )}
            </div>

            <p className="text-sm text-zinc-700 leading-relaxed mb-6">{product.description}</p>

            {/* Color Selector */}
            {product.colors.length > 0 && (
              <div className="mb-5">
                <p className="text-xs uppercase tracking-wider text-zinc-500 font-semibold mb-2">
                  Finish / Dial Color · <span className="text-[#0A0A0B]">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c.name)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs border transition-colors ${
                        selectedColor === c.name
                          ? 'border-[#0A0A0B] bg-white font-medium'
                          : 'border-black/15 hover:border-black/40'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 border border-black/20 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Strap / Style Selector */}
            {product.styles.length > 0 && (
              <div className="mb-6">
                <p className="text-xs uppercase tracking-wider text-zinc-500 font-semibold mb-2">
                  Strap / Bracelet Style
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.styles.map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setSelectedStyle(style)}
                      className={`px-3.5 py-2 text-xs border transition-colors ${
                        selectedStyle === style
                          ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]'
                          : 'bg-white text-zinc-700 border-black/15 hover:border-black/40'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stock & Quantity */}
            <div className="flex items-center justify-between border-y border-black/10 py-4 mb-6">
              <div className="text-xs">
                <span className="font-semibold text-[#0A0A0B]">Availability: </span>
                <span className={outOfStock ? 'text-red-700 font-medium' : 'text-emerald-800 font-medium'}>
                  {outOfStock
                    ? 'Currently Out of Stock'
                    : product.stock <= 5
                      ? `Low Stock · Only ${product.stock} left`
                      : `In Stock · ${product.stock} pieces ready`}
                </span>
              </div>

              <div className="inline-flex items-center border border-black/20 bg-white">
                <button
                  type="button"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-zinc-700 hover:bg-black/5 disabled:opacity-40"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-4 text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  disabled={outOfStock || quantity >= product.stock}
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  aria-label="Increase quantity"
                  className="p-2.5 text-zinc-700 hover:bg-black/5 disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Primary Purchase CTAs */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onAddToCart(product, selectedColor, selectedStyle, quantity)}
                className="sm:col-span-5 py-3.5 px-5 bg-[#0A0A0B] text-white text-xs font-semibold tracking-[0.15em] uppercase hover:bg-[#1C1C1F] disabled:bg-zinc-300 transition-colors"
              >
                Add to Cart
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onBuyNow(product, selectedColor, selectedStyle, quantity)}
                className="sm:col-span-5 py-3.5 px-5 bg-[#C8A253] text-[#0A0A0B] text-xs font-semibold tracking-[0.15em] uppercase hover:bg-[#D8B464] disabled:bg-zinc-200 transition-colors"
              >
                Buy Now
              </button>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className="sm:col-span-2 py-3.5 border border-black/20 flex items-center justify-center hover:border-[#0A0A0B] transition-colors"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#C8A253] text-[#C8A253]' : 'text-[#0A0A0B]'}`} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs text-zinc-600 pt-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#9A7832] shrink-0" />
                <span>5-Year Swiss Movement Warranty</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#9A7832] shrink-0" />
                <span>Cash on Delivery &amp; Express Courier</span>
              </div>
            </div>
          </div>
        </div>

        {/* Specifications & Reviews */}
        <div className="border-t border-black/10 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 bg-white">
          <div className="lg:col-span-5">
            <h3 className="font-display text-2xl font-semibold text-[#0A0A0B] mb-4">
              Technical Specifications
            </h3>
            <dl className="divide-y divide-black/8 border-y border-black/8 text-sm">
              {Object.entries(product.specs).map(([key, value]) => (
                <div key={key} className="py-3 flex justify-between gap-4">
                  <dt className="text-zinc-500">{key}</dt>
                  <dd className="text-[#0A0A0B] font-medium text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-7">
            <h3 className="font-display text-2xl font-semibold text-[#0A0A0B] mb-4">
              Owner Ratings &amp; Reviews
            </h3>

            {loadingReviews ? (
              <p className="text-sm text-zinc-500 mb-6">Loading verified owner reviews...</p>
            ) : reviews.length === 0 ? (
              <p className="text-sm text-zinc-500 mb-6">
                No reviews recorded for this reference yet. Be the first owner to share your impression.
              </p>
            ) : (
              <div className="divide-y divide-black/8 mb-8 max-h-64 overflow-y-auto pr-2">
                {reviews.map((r) => (
                  <div key={r.id} className="py-4">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-[#0A0A0B]">{r.title}</span>
                      <span className="inline-flex items-center gap-0.5 text-xs text-[#9A7832] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#C8A253] text-[#C8A253]" />
                        {r.rating}.0
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed mb-1.5">{r.comment}</p>
                    <p className="text-[11px] text-zinc-400">
                      {r.author_name}
                      {r.verified_purchase ? ' · Verified Collector' : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleReviewSubmit} className="bg-[#FAF9F6] border border-black/10 p-5 space-y-3">
              <p className="text-xs uppercase tracking-wider font-semibold text-[#0A0A0B]">
                Write a Review
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  placeholder="Your Name"
                  className="px-3 py-2 bg-white border border-black/15 text-xs focus:outline-none focus:border-[#C8A253]"
                />
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  aria-label="Star rating"
                  className="px-3 py-2 bg-white border border-black/15 text-xs focus:outline-none focus:border-[#C8A253]"
                >
                  <option value={5}>5 Stars — Exceptional</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Satisfactory</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Headline (e.g., Impeccable daily chronometer)"
                className="w-full px-3 py-2 bg-white border border-black/15 text-xs focus:outline-none focus:border-[#C8A253]"
              />
              <textarea
                required
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your thoughts on finishing, wrist feel, and timekeeping..."
                className="w-full px-3 py-2 bg-white border border-black/15 text-xs focus:outline-none focus:border-[#C8A253]"
              />
              {reviewError && <p className="text-xs text-red-700">{reviewError}</p>}
              {reviewSuccess && <p className="text-xs text-emerald-800">Thank you — your review is now live.</p>}
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="px-5 py-2.5 bg-[#0A0A0B] text-white text-xs font-medium tracking-wider uppercase hover:bg-zinc-800 disabled:opacity-60 transition-colors"
              >
                {reviewSubmitting ? 'Publishing...' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
