export interface ColorOption {
  name: string;
  hex: string;
}

export interface WatchProduct {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  price: number;
  discountPrice: number | null;
  description: string;
  colors: ColorOption[];
  styles: string[];
  specs: Record<string, string>;
  stock: number;
  imageUrl: string;
  gallery: string[];
  popularity: number;
  avgRating: number;
  reviewCount: number;
  createdAt: string;
}

export interface WatchReview {
  id: number;
  author_name: string;
  rating: number;
  title: string;
  comment: string;
  verified_purchase: number;
  created_at: string;
}

export interface CartItem {
  key: string;
  product: WatchProduct;
  selectedColor: string;
  selectedStyle: string;
  quantity: number;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  role: 'customer' | 'admin';
}

export interface OrderItem {
  id?: number;
  product_id?: number;
  product_name: string;
  product_image: string;
  selected_color: string;
  selected_style: string;
  quantity: number;
  unit_price: number;
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface OrderRecord {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_address: string;
  city: string;
  postal_code: string;
  payment_method: 'cod' | 'card_intent';
  payment_status: 'pending' | 'paid' | 'refunded';
  status: OrderStatus;
  promo_code: string;
  subtotal: number;
  discount_total: number;
  shipping_fee: number;
  total_amount: number;
  notes: string;
  created_at: string;
  items: OrderItem[];
}

export interface StoreConfig {
  shippingFee: number;
  freeShippingThreshold: number;
  promoCode: string;
  promoDiscountPercent: number;
  whatsappNumber: string;
}

export interface AdminStats {
  totalRevenue: number;
  activeOrderCount: number;
  totalOrders: number;
  totalProducts: number;
  lowStockCount: number;
  totalCustomers: number;
  subscribersCount: number;
  statusBreakdown: Array<{ status: string; count: number; total: number }>;
  categoryPerformance: Array<{ category: string; unitsSold: number; revenue: number }>;
}

export interface CustomerSummary {
  id: number;
  name: string;
  email: string;
  phone: string;
  city: string;
  created_at: string;
  order_count: number;
  total_spent: number;
}

export const WATCH_CATEGORIES = [
  'All',
  "Men's Watches",
  "Women's Watches",
  'Luxury Watches',
  'Sports Watches',
  'Smart Watches',
  'Casual Watches',
  'New Arrivals',
  'Best Sellers',
] as const;

export type CategoryFilter = (typeof WATCH_CATEGORIES)[number];
export type SortOption = 'popular' | 'price_asc' | 'price_desc' | 'newest';
export type ActiveView = 'store' | 'account' | 'track' | 'admin';
