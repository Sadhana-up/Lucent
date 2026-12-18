// ─── Core entity types ───────────────────────────────────────────────────────

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  isPrimary: boolean;
  sortOrder?: number;
  altText?: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface SellerProfile {
  id: string;
  userId: string;
  storeName: string;
  storeSlug: string;
  bio?: string | null;
  logo?: string | null;
  banner?: string | null;
  contactEmail?: string | null;
  phone?: string | null;
  isVerified: boolean;
  verifiedAt?: string | null;
  createdAt?: string;
  _count?: { products: number };
  products?: Product[];
  totalProducts?: number;
  avgRating?: number | null;
  totalReviews?: number;
  user?: { id: string; name: string; email?: string; image?: string | null };
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  rating: number;
  comment?: string | null;
  isVerified?: boolean;
  createdAt: string;
  user?: { id: string; name: string; image?: string | null };
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state?: string | null;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AddressInput {
  label?: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state?: string | null;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isDefault?: boolean;
}

export interface Recommendation {
  id: string;
  title: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  image: string | null;
  category: string | null;
  avgRating: number | null;
  reviewCount: number;
  reasons?: string[];
}

// ─── Reviews ──────────────────────────────────────────────────────────────────

export interface ReviewEligibility {
  canReview: boolean;
  hasPurchased: boolean;
  hasReviewed: boolean;
  myReview: {
    id: string;
    rating: number;
    comment: string | null;
    isVerified?: boolean;
    createdAt: string;
    user?: { name: string; image?: string | null };
  } | null;
}

export interface ProductReviewsResponse {
  reviews: Review[];
  avgRating: number | null;
  reviewCount: number;
  eligibility: ReviewEligibility;
}

export interface Product {
  id: string;
  sellerId: string;
  categoryId?: string | null;
  title: string;
  slug: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  skinType?: string | null;
  skinConcerns?: string | null;
  ingredients?: string | null;
  usageInstructions?: string | null;
  status: string;
  createdAt: string;
  updatedAt?: string;
  images: ProductImage[];
  category?: Category | null;
  seller?: {
    storeName: string;
    storeSlug: string;
    logo?: string | null;
    isVerified: boolean;
    user?: { name: string; email?: string };
  };
  reviews?: Review[];
  avgRating?: number | null;
  reviewCount?: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  price: number;
  titleSnapshot?: string | null;
  priceSnapshot?: number | null;
  imageSnapshot?: string | null;
  sellerIdSnapshot?: string | null;
  productTitle?: string | null;
  productImage?: string | null;
  product: Product;
}

export interface OrderFulfillment {
  id: string;
  orderId: string;
  sellerId: string;
  status: string;
  trackingNumber?: string | null;
  carrier?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  cashCollectedAt?: string | null;
  seller?: {
    id?: string;
    storeName: string;
    storeSlug?: string;
    logo?: string | null;
  } | null;
}

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED'
  | 'RETURNED'
  | 'REFUNDED';

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  status: OrderStatus;
  totalAmount: number;
  subtotal?: number;
  shippingFee?: number;
  shippingCost?: number;
  discount?: number;
  discountAmount?: number;
  currency?: string;
  shippingAddress: string;
  latitude?: number | null;
  longitude?: number | null;
  contactPhone: string;
  notes?: string | null;
  paymentProvider?: string | null;
  paymentStatus: string;
  paymentRef?: string | null;
  trackingNumber?: string | null;
  trackingCarrier?: string | null;
  carrier?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  returnReason?: string | null;
  returnRequestedAt?: string | null;
  refundStatus?: string;
  refundReason?: string | null;
  refundRequestedAt?: string | null;
  refundedAt?: string | null;
  refundAmount?: number | null;
  createdAt: string;
  updatedAt?: string;
  items: OrderItem[];
  fulfillments?: OrderFulfillment[];
  events?: OrderEvent[];
  customer?: { id: string; name: string; email: string; image?: string | null };
}

export interface OrderEvent {
  id: string;
  orderId: string;
  event: string;
  status?: string;
  note?: string | null;
  actorRole?: string | null;
  createdAt: string;
  actor?: { name: string } | null;
}

// ─── Seller order (GET /api/seller/orders) ───────────────────────────────────

export interface SellerOrderItem {
  id: string;
  quantity: number;
  price: number;
  product: {
    id: string;
    title: string;
    slug: string;
    images: { url: string }[];
  };
}

export interface SellerOrder {
  id: string;
  orderNumber: string;
  /** Seller-specific fulfilment status. */
  status: OrderStatus;
  orderStatus?: OrderStatus;
  paymentStatus: string;
  paymentProvider?: string | null;
  subtotal?: number;
  shippingFee?: number;
  discount?: number;
  currency?: string;
  totalAmount: number;
  sellerSubtotal: number;
  shippingAddress: string;
  latitude?: number | null;
  longitude?: number | null;
  contactPhone: string;
  notes?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  fulfillmentId?: string | null;
  cashCollectedAt?: string | null;
  canMarkCashCollected?: boolean;
  isMultiSeller?: boolean;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  refundStatus: string;
  refundReason?: string | null;
  returnReason?: string | null;
  refundAmount?: number | null;
  refundRequestedAt?: string | null;
  refundedAt?: string | null;
  returnRequestedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  customer?: { name: string };
  items: SellerOrderItem[];
}

export interface AdminStats {
  users: {
    total: number;
    byRole: Record<string, number>;
    newLast7Days: number;
    unverifiedSellers: number;
  };
  products: {
    total: number;
    active: number;
    lowStock: number;
    categories: number;
  };
  orders: {
    total: number;
    byStatus: Record<string, number>;
    newLast7Days: number;
    revenue: number;
    revenueExcludingCancelled: number;
    pendingRefunds?: number;
  };
  reviews: { total: number };
  recentOrders: {
    id: string;
    orderNumber: string;
    status: string;
    totalAmount: number;
    createdAt: string;
    customer: { name: string; email: string };
  }[];
  recentUsers: {
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt: string;
  }[];
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  banned?: boolean;
  banReason?: string | null;
  banExpires?: string | null;
  createdAt: string;
  image?: string | null;
  sellerProfile?: {
    id: string;
    storeName: string;
    storeSlug: string;
    isVerified: boolean;
  } | null;
  _count?: { orders: number; reviews: number };
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  image?: string | null;
  phone?: string | null;
  skinType?: string | null;
  skinConcerns?: string | null;
  onboardingCompleted?: boolean;
  onboardingSkipped?: boolean;
  phoneVerified?: boolean;
  createdAt?: string;
}

// ─── Server-side Cart ─────────────────────────────────────────────────────────

export interface ServerCartItem {
  id: string;
  cartId?: string;
  productId: string;
  quantity: number;
  effectivePrice?: number;
  inStock?: boolean;
  unavailableReason?: string | null;
  product: Product;
}

export interface ServerCart {
  id?: string;
  userId?: string;
  items: ServerCartItem[];
  total?: number;
  itemCount?: number;
}

// ─── Wishlist ──────────────────────────────────────────────────────────────────

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
  product: Product;
}

// ─── Routines ─────────────────────────────────────────────────────────────────

export type TimeOfDay = 'MORNING' | 'EVENING';

export interface RoutineStep {
  id: string;
  routineId?: string;
  productId: string;
  timeOfDay: TimeOfDay;
  stepOrder: number;
  notes?: string | null;
  titleSnapshot?: string | null;
  imageSnapshot?: string | null;
  priceSnapshot?: number | null;
  completedToday: boolean;
  product: Product | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoutineCompletion {
  stepId: string;
  day: string;
}

export interface Routine {
  id: string;
  userId?: string;
  name: string;
  description?: string | null;
  skinType?: string | null;
  concerns?: string | null;
  isArchived?: boolean;
  createdAt: string;
  updatedAt?: string;
  steps: RoutineStep[];
  completions?: RoutineCompletion[];
}

// ─── Paginated API envelopes (new backend contracts) ─────────────────────────

export interface PaginatedProducts {
  products: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedOrders {
  orders: Order[];
  total: number;
  page: number;
  limit: number;
}

export interface PaginatedUsers {
  users: UserSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface PaginatedSellers {
  sellers: SellerProfile[];
  total: number;
  page: number;
  limit: number;
}

export interface PaginatedSellerProducts {
  products: Product[];
  total: number;
  page: number;
  limit: number;
}

export interface PaginatedWishlist {
  items: WishlistItem[];
  total: number;
  page: number;
  limit: number;
}

// ─── Chat history ─────────────────────────────────────────────────────────────

export interface ChatSessionSummary {
  id: string;
  title: string;
  preview: string;
  last_update_time: number;
}

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string;
  timestamp?: number;
}

// ─── Notifications ────────────────────────────────────────────────────────────

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  orderId: string | null;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface AdminReview {
  id: string;
  rating: number;
  comment?: string | null;
  isVerified?: boolean;
  createdAt: string;
  user?: { id?: string; name: string; email: string } | null;
  product?: {
    id?: string;
    title: string;
    slug?: string;
    seller?: { storeName: string } | null;
  } | null;
}

export interface AdminProduct extends Product {
  _count?: { reviews: number };
}

// ─── Audit log ────────────────────────────────────────────────────────────────

export interface AuditEntry {
  id: string;
  action: string;
  /** Raw target string from the API, e.g. `user:<id>` or `seller:<id>`. */
  target?: string;
  metadata?: Record<string, unknown> | null;
  /** Derived entity kind for display. */
  entity: string;
  entityId: string;
  createdAt: string;
  actor?: { name?: string; email?: string } | null;
}
