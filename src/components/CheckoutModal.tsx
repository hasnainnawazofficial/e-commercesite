import { useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck, Truck, X } from 'lucide-react';
import { apiRequest, formatCurrency } from '../lib/api';
import type { CartItem, OrderRecord, StoreConfig, UserProfile } from '../types/store';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  user: UserProfile | null;
  storeConfig: StoreConfig;
  appliedPromo: { code: string; discountPercent: number } | null;
  onClose: () => void;
  onOrderSuccess: (order: OrderRecord) => void;
  onGoToTrackOrder: (orderNumber: string, email: string) => void;
}

export function CheckoutModal({
  open,
  items,
  user,
  storeConfig,
  appliedPromo,
  onClose,
  onOrderSuccess,
  onGoToTrackOrder,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [postalCode, setPostalCode] = useState(user?.postalCode || '');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card_intent'>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => {
    const unit = item.product.discountPrice ?? item.product.price;
    return sum + unit * item.quantity;
  }, 0);
  const discountTotal = appliedPromo
    ? Math.round(subtotal * (appliedPromo.discountPercent / 100))
    : 0;
  const afterDiscount = Math.max(0, subtotal - discountTotal);
  const shippingFee = afterDiscount >= storeConfig.freeShippingThreshold ? 0 : storeConfig.shippingFee;
  const grandTotal = afterDiscount + shippingFee;

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      let paymentReference = '';
      if (paymentMethod === 'card_intent') {
        const intent = await apiRequest<{ intentReference: string }>('/api/payments/create-intent', {
          method: 'POST',
          body: JSON.stringify({ amount: grandTotal }),
        });
        paymentReference = intent.intentReference;
      }

      const res = await apiRequest<{
        order: {
          id: number;
          orderNumber: string;
          customerName: string;
          customerEmail: string;
          customerPhone: string;
          deliveryAddress: string;
          city: string;
          postalCode: string;
          paymentMethod: 'cod' | 'card_intent';
          paymentStatus: 'pending' | 'paid';
          status: OrderRecord['status'];
          promoCode: string;
          subtotal: number;
          discountTotal: number;
          shippingFee: number;
          totalAmount: number;
          items: Array<{
            productId: number;
            name: string;
            imageUrl: string;
            selectedColor: string;
            selectedStyle: string;
            quantity: number;
            unitPrice: number;
          }>;
          createdAt: string;
        };
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          deliveryAddress,
          city,
          postalCode,
          notes,
          paymentMethod,
          paymentReference,
          promoCode: appliedPromo?.code || '',
          items: items.map((i) => ({
            productId: i.product.id,
            selectedColor: i.selectedColor,
            selectedStyle: i.selectedStyle,
            quantity: i.quantity,
          })),
        }),
      });

      const formattedOrder: OrderRecord = {
        id: res.order.id,
        order_number: res.order.orderNumber,
        customer_name: res.order.customerName,
        customer_phone: res.order.customerPhone,
        customer_email: res.order.customerEmail,
        delivery_address: res.order.deliveryAddress,
        city: res.order.city,
        postal_code: res.order.postalCode,
        payment_method: res.order.paymentMethod,
        payment_status: res.order.paymentStatus,
        status: res.order.status,
        promo_code: res.order.promoCode,
        subtotal: res.order.subtotal,
        discount_total: res.order.discountTotal,
        shipping_fee: res.order.shippingFee,
        total_amount: res.order.totalAmount,
        notes,
        created_at: res.order.createdAt,
        items: res.order.items.map((it) => ({
          product_id: it.productId,
          product_name: it.name,
          product_image: it.imageUrl,
          selected_color: it.selectedColor,
          selected_style: it.selectedStyle,
          quantity: it.quantity,
          unit_price: it.unitPrice,
        })),
      };

      setConfirmedOrder(formattedOrder);
      onOrderSuccess(formattedOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 flex justify-center items-start" role="dialog" aria-modal="true" aria-label="Checkout">
      <div className="bg-[#FAF9F6] text-[#0A0A0B] w-full max-w-4xl my-4 border border-black/15 shadow-2xl relative">
        <div className="px-6 sm:px-8 py-5 bg-[#0A0A0B] text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C8A253]">Véron Genève</p>
            <h2 className="font-display text-2xl font-semibold">
              {confirmedOrder ? 'Order Confirmation' : 'Secure Acquisition Checkout'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close checkout"
            className="p-2 text-zinc-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-6 sm:p-10 space-y-6">
            <div className="flex items-start gap-4 pb-6 border-b border-black/10">
              <CheckCircle2 className="w-8 h-8 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs uppercase tracking-wider text-zinc-500 mb-1">
                  Order #{confirmedOrder.order_number} · {confirmedOrder.status}
                </p>
                <h3 className="font-display text-3xl font-semibold text-[#0A0A0B] mb-2">
                  Thank you, {confirmedOrder.customer_name}
                </h3>
                <p className="text-sm text-zinc-600">
                  Your order has been registered in our Geneva dispatch queue. Confirmation details
                  have been prepared for <span className="font-medium text-[#0A0A0B]">{confirmedOrder.customer_email}</span>.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm bg-white border border-black/10 p-6">
              <div>
                <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Delivery Destination</p>
                <p className="font-medium text-[#0A0A0B]">{confirmedOrder.customer_name}</p>
                <p className="text-zinc-600">{confirmedOrder.delivery_address}</p>
                <p className="text-zinc-600">
                  {confirmedOrder.city} {confirmedOrder.postal_code}
                </p>
                <p className="text-zinc-600 mt-1">{confirmedOrder.customer_phone}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Payment &amp; Fulfillment</p>
                <p className="font-medium text-[#0A0A0B]">
                  {confirmedOrder.payment_method === 'cod'
                    ? 'Cash on Delivery'
                    : 'Card / Online Payment (Authorized)'}
                </p>
                <p className="text-zinc-600 capitalize">Payment Status: {confirmedOrder.payment_status}</p>
                <p className="text-zinc-600 mt-1 tabular-nums font-semibold">
                  Total Amount: {formatCurrency(confirmedOrder.total_amount)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-black/10 p-6">
              <p className="text-xs uppercase tracking-wider text-zinc-500 mb-3">Timepieces Ordered</p>
              <div className="divide-y divide-black/8">
                {confirmedOrder.items.map((item, idx) => (
                  <div key={idx} className="py-3 flex justify-between items-center text-sm">
                    <div>
                      <p className="font-medium text-[#0A0A0B]">
                        {item.product_name} × {item.quantity}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {item.selected_color} · {item.selected_style}
                      </p>
                    </div>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(item.unit_price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 justify-end">
              <button
                type="button"
                onClick={() => {
                  const num = confirmedOrder.order_number;
                  const em = confirmedOrder.customer_email;
                  setConfirmedOrder(null);
                  onClose();
                  onGoToTrackOrder(num, em);
                }}
                className="px-6 py-3 bg-[#C8A253] text-[#0A0A0B] text-xs font-semibold tracking-wider uppercase hover:bg-[#D8B464]"
              >
                Track Order Status
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="px-6 py-3 bg-[#0A0A0B] text-white text-xs font-semibold tracking-wider uppercase"
              >
                Return to Boutique
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitOrder} className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-5">
              <h3 className="font-display text-2xl font-semibold text-[#0A0A0B]">
                Client &amp; Delivery Information
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Alexander Laurent"
                    className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 555 234 8890"
                    className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="client@domain.com"
                  className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Delivery Street Address *</label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="240 Madison Avenue, Suite 14B"
                  className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="New York"
                    className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Postal Code</label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="10016"
                    className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Delivery Notes (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gift wrap or signature courier preference"
                  className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div className="pt-2">
                <h4 className="text-xs uppercase tracking-wider font-semibold text-zinc-600 mb-3">
                  Payment Method
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`p-4 text-left border transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-[#0A0A0B] bg-white'
                        : 'border-black/15 bg-white/60 hover:border-black/35'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-[#0A0A0B] mb-1">
                      <Truck className="w-4 h-4 text-[#9A7832]" />
                      <span>Cash on Delivery</span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Pay upon insured hand-delivery and inspection.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card_intent')}
                    className={`p-4 text-left border transition-colors ${
                      paymentMethod === 'card_intent'
                        ? 'border-[#0A0A0B] bg-white'
                        : 'border-black/15 bg-white/60 hover:border-black/35'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-[#0A0A0B] mb-1">
                      <CreditCard className="w-4 h-4 text-[#9A7832]" />
                      <span>Online Card Gateway</span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Gateway-ready instant payment authorization.
                    </p>
                  </button>
                </div>
              </div>
            </div>

            {/* Order Summary Sidebar */}
            <div className="lg:col-span-5 bg-white border border-black/10 p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#0A0A0B] mb-4">
                  Order Summary
                </h3>
                <div className="divide-y divide-black/8 max-h-60 overflow-y-auto mb-5">
                  {items.map((item) => {
                    const unit = item.product.discountPrice ?? item.product.price;
                    return (
                      <div key={item.key} className="py-3 flex justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-[#0A0A0B] truncate">
                            {item.product.name} × {item.quantity}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {item.selectedColor} · {item.selectedStyle}
                          </p>
                        </div>
                        <span className="tabular-nums font-medium shrink-0">
                          {formatCurrency(unit * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2 text-sm border-t border-black/10 pt-4 tabular-nums">
                  <div className="flex justify-between text-zinc-600">
                    <span>Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {discountTotal > 0 && (
                    <div className="flex justify-between text-emerald-800">
                      <span>Promo ({appliedPromo?.code})</span>
                      <span>-{formatCurrency(discountTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-zinc-600">
                    <span>Shipping</span>
                    <span>{shippingFee === 0 ? 'Complimentary' : formatCurrency(shippingFee)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-semibold text-[#0A0A0B] pt-2 border-t border-black/10">
                    <span>Total Due</span>
                    <span>{formatCurrency(grandTotal)}</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 space-y-3">
                {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting || items.length === 0}
                  className="w-full py-3.5 bg-[#0A0A0B] text-white text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#1C1C1F] disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? 'Confirming Order...'
                    : paymentMethod === 'cod'
                      ? `Place COD Order · ${formatCurrency(grandTotal)}`
                      : `Authorize & Place Order · ${formatCurrency(grandTotal)}`}
                </button>
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#9A7832]" />
                  <span>Server-verified pricing &amp; stock reservation</span>
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
