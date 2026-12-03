import { useState, type FormEvent } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { apiRequest, formatCurrency } from '../lib/api';
import type { CartItem, StoreConfig } from '../types/store';
import { WatchVisual } from './WatchVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  storeConfig: StoreConfig;
  appliedPromo: { code: string; discountPercent: number } | null;
  onClose: () => void;
  onUpdateQty: (key: string, quantity: number) => void;
  onRemoveItem: (key: string) => void;
  onApplyPromo: (promo: { code: string; discountPercent: number } | null) => void;
  onProceedCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  storeConfig,
  appliedPromo,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyPromo,
  onProceedCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState(appliedPromo?.code || '');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => {
    const unit = item.product.discountPrice ?? item.product.price;
    return sum + unit * item.quantity;
  }, 0);

  const discountTotal = appliedPromo
    ? Math.round(subtotal * (appliedPromo.discountPercent / 100))
    : 0;
  const afterDiscount = Math.max(0, subtotal - discountTotal);
  const shippingFee =
    items.length === 0
      ? 0
      : afterDiscount >= storeConfig.freeShippingThreshold
        ? 0
        : storeConfig.shippingFee;
  const grandTotal = afterDiscount + shippingFee;
  const remainingForFreeShipping = Math.max(0, storeConfig.freeShippingThreshold - afterDiscount);

  const handlePromoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    if (!promoInput.trim()) {
      onApplyPromo(null);
      return;
    }
    setValidatingPromo(true);
    try {
      const res = await apiRequest<{ valid: boolean; code: string; discountPercent: number }>(
        '/api/promo/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code: promoInput.trim() }),
        }
      );
      onApplyPromo({ code: res.code, discountPercent: res.discountPercent });
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Invalid promo code');
      onApplyPromo(null);
    } finally {
      setValidatingPromo(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div className="w-full max-w-md bg-[#FAF9F6] text-[#0A0A0B] h-full flex flex-col shadow-2xl border-l border-black/15">
        <div className="px-6 py-5 border-b border-black/10 flex items-center justify-between bg-white">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0A0A0B]">Shopping Bag</h2>
            <p className="text-xs text-zinc-500 tabular-nums">
              {items.reduce((acc, i) => acc + i.quantity, 0)} timepiece(s) selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-2 text-zinc-600 hover:text-[#0A0A0B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-6 py-2.5 bg-[#0A0A0B] text-[#FAF9F6] text-xs">
            {remainingForFreeShipping === 0
              ? 'Complimentary insured courier delivery unlocked.'
              : `Add ${formatCurrency(remainingForFreeShipping)} more for complimentary insured delivery.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-2xl text-[#0A0A0B] mb-2">Your bag is empty</p>
              <p className="text-sm text-zinc-500 mb-6">
                Explore our Swiss mechanical, sports, and smart timepieces to begin.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 bg-[#0A0A0B] text-white text-xs font-semibold tracking-wider uppercase"
              >
                Browse Watches
              </button>
            </div>
          ) : (
            items.map((item) => {
              const unitPrice = item.product.discountPrice ?? item.product.price;
              return (
                <div key={item.key} className="flex gap-4 pb-5 border-b border-black/10">
                  <div className="w-24 h-20 bg-[#141416] shrink-0 overflow-hidden">
                    <WatchVisual src={item.product.imageUrl} alt={item.product.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#0A0A0B] truncate">
                        {item.product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remove ${item.product.name}`}
                        className="p-1 text-zinc-400 hover:text-red-700 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-500 truncate mb-3">
                      {item.selectedColor} · {item.selectedStyle}
                    </p>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center border border-black/15 bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 hover:bg-black/5"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-3 text-xs font-medium tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.product.stock}
                          onClick={() => onUpdateQty(item.key, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 hover:bg-black/5 disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#0A0A0B] tabular-nums">
                        {formatCurrency(unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 bg-white border-t border-black/10 space-y-4">
            <form onSubmit={handlePromoSubmit} className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder={`Promo code (try ${storeConfig.promoCode})`}
                aria-label="Promo code"
                className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-black/15 text-xs uppercase focus:outline-none focus:border-[#C8A253]"
              />
              <button
                type="submit"
                disabled={validatingPromo}
                className="px-4 py-2 border border-black/20 text-xs font-medium hover:border-[#0A0A0B] transition-colors"
              >
                {validatingPromo ? '...' : 'Apply'}
              </button>
            </form>
            {promoError && <p className="text-xs text-red-700">{promoError}</p>}
            {appliedPromo && (
              <div className="flex items-center justify-between text-xs text-emerald-800">
                <span>
                  Code {appliedPromo.code} applied ({appliedPromo.discountPercent}% off)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onApplyPromo(null);
                    setPromoInput('');
                  }}
                  className="underline"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-sm pt-2 border-t border-black/10 tabular-nums">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {discountTotal > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Privilege Discount</span>
                  <span>-{formatCurrency(discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>Insured Shipping</span>
                <span>{shippingFee === 0 ? 'Complimentary' : formatCurrency(shippingFee)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#0A0A0B] pt-2 border-t border-black/10">
                <span>Total</span>
                <span>{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedCheckout}
              className="w-full py-3.5 bg-[#0A0A0B] text-white text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#1C1C1F] transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
