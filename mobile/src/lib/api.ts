import { fetch as expoFetch } from 'expo/fetch';
import * as SecureStore from 'expo-secure-store';
import { API_URL, authClient } from './auth-client';
import type { DeliveryLocation, GeocodeResult } from './geo';
import {
  AddressInput,
  AdminProduct,
  AdminReview,
  AppNotification,
  AuditEntry,
  Category,
  ChatHistoryMessage,
  ChatSessionSummary,
  Order,
  PaginatedOrders,
  PaginatedProducts,
  PaginatedSellers,
  PaginatedUsers,
  PaginatedWishlist,
  Product,
  Routine,
  ServerCart,
  SavedAddress,
  Recommendation,
  SellerOrder,
  SellerProfile,
  UserProfile,
  UserSummary,
  WishlistItem,
  PaginatedSellerProducts,
  ProductReviewsResponse,
} from './types';

// ─── Formatting helpers ───────────────────────────────────────────────────────

export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null || isNaN(amount)) return 'Rs. 0';
  return `Rs. ${Number(amount).toLocaleString('en-IN')}`;
}

export function resolveImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_URL}${cleanPath}`;
}

// ─── Auth headers ─────────────────────────────────────────────────────────────

async function getAuthHeaders(): Promise<HeadersInit> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  try {
    const cookie = await authClient.getCookie();
    if (cookie) {
      headers['Cookie'] = cookie;
    }
  } catch {
    // ignore – no cookie means unauthenticated
  }
  return headers;
}

// ─── Generic request wrapper ─────────────────────────────────────────────────

export async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: string | null; status: number | null }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const url = endpoint.startsWith('http') ? endpoint : `${API_URL}${endpoint}`;
    const sameOrigin = url.startsWith(`${API_URL}/`) || url === API_URL;
    const authHeaders = sameOrigin ? await getAuthHeaders() : { Accept: 'application/json' };
    const isFormData = options.body instanceof FormData;

    const finalHeaders: Record<string, string> = {
      ...(authHeaders as Record<string, string>),
      ...((options.headers as Record<string, string>) || {}),
    };
    if (!isFormData && !finalHeaders['Content-Type']) {
      finalHeaders['Content-Type'] = 'application/json';
    }

    const res = await fetch(url, {
      ...options,
      headers: finalHeaders,
      signal: options.signal ?? controller.signal,
    });
    const json = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        data: null,
        error: json?.error || `Request failed with status ${res.status}`,
        status: res.status,
      };
    }
    return { data: json as T, error: null, status: res.status };
  } catch (err: any) {
    const aborted = err?.name === 'AbortError';
    if (!aborted && __DEV__) {
      console.error(`API Error [${endpoint.split('?')[0]}]:`, err instanceof Error ? err.name : 'unknown');
    }
    return {
      data: null,
      error: aborted ? 'The request timed out. Check your connection and try again.' : err?.message || 'Network request failed',
      status: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/** Unique enough for per-user checkout idempotency on device. */
export function newIdempotencyKey(): string {
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

// ─── Paginated-envelope normalisers ─────────────────────────────────────────
// The web API now returns envelopes like { products, total, page, limit }.
// These helpers unwrap them so callers get plain arrays.

function extractProducts(raw: any): Product[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.products)) return raw.products;
  return [];
}

function extractOrders(raw: any): Order[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.orders)) return raw.orders;
  return [];
}

function extractUsers(raw: any): UserSummary[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.users)) return raw.users;
  return [];
}

function extractSellers(raw: any): SellerProfile[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.sellers)) return raw.sellers;
  return [];
}

function extractWishlistItems(raw: any): WishlistItem[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

function extractRoutines(raw: any): Routine[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.routines)) return raw.routines;
  return [];
}

// ─── API surface ──────────────────────────────────────────────────────────────

export const api = {
  // ── Profile ──────────────────────────────────────────────────────────────

  async getProfile() {
    return request<UserProfile>('/api/profile');
  },

  async updateProfile(data: {
    skinType?: string;
    skinConcerns?: string;
    onboardingCompleted?: boolean;
    onboardingSkipped?: boolean;
    name?: string;
    image?: string;
    phone?: string;
  }) {
    return request<UserProfile>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async deleteAccount(data: {
    confirm: string;
    confirmEmail: string;
    password?: string;
  }) {
    return request<{ ok: boolean; ordersRetained: number }>('/api/account', {
      method: 'DELETE',
      body: JSON.stringify(data),
    });
  },

  // ── Notifications ────────────────────────────────────────────────────────

  async getNotifications(params?: { page?: number; limit?: number; unread?: boolean }) {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', String(params.page));
    if (params?.limit) q.append('limit', String(params.limit));
    if (params?.unread) q.append('unread', 'true');
    const query = q.toString();
    return request<{
      notifications: AppNotification[];
      total: number;
      unread: number;
      page: number;
      limit: number;
    }>(`/api/notifications${query ? `?${query}` : ''}`);
  },

  async markNotificationRead(id: string, read = true) {
    return request<{ ok: boolean }>(`/api/notifications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ read }),
    });
  },

  async markAllNotificationsRead() {
    return request<{ ok: boolean; updated: number }>('/api/notifications', {
      method: 'PATCH',
      body: JSON.stringify({ read: true }),
    });
  },

  // ── Products ─────────────────────────────────────────────────────────────

  async getProducts(params?: {
    search?: string;
    category?: string;
    skinType?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.category) q.append('category', params.category);
    if (params?.skinType) q.append('skinType', params.skinType);
    if (params?.minPrice != null) q.append('minPrice', String(params.minPrice));
    if (params?.maxPrice != null) q.append('maxPrice', String(params.maxPrice));
    if (params?.sort) q.append('sort', params.sort);
    if (params?.page != null) q.append('page', String(params.page));
    if (params?.limit != null) q.append('limit', String(params.limit));
    const qs = q.toString();
    const res = await request<PaginatedProducts | Product[]>(`/api/products${qs ? `?${qs}` : ''}`);
    return { data: extractProducts(res.data), error: res.error };
  },

  /** Paginated catalog query that preserves total/totalPages metadata. */
  async getProductsPage(params?: {
    search?: string;
    category?: string;
    skinType?: string;
    concern?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.category) q.append('category', params.category);
    if (params?.skinType) q.append('skinType', params.skinType);
    if (params?.concern) q.append('concern', params.concern);
    if (params?.minPrice != null) q.append('minPrice', String(params.minPrice));
    if (params?.maxPrice != null) q.append('maxPrice', String(params.maxPrice));
    if (params?.sort) q.append('sort', params.sort);
    if (params?.page != null) q.append('page', String(params.page));
    if (params?.limit != null) q.append('limit', String(params.limit));
    const qs = q.toString();
    return request<PaginatedProducts>(`/api/products${qs ? `?${qs}` : ''}`);
  },

  async getProduct(slug: string) {
    return request<Product>(`/api/products/${slug}`);
  },

  async getProductReviews(slug: string) {
    return request<ProductReviewsResponse>(`/api/products/${slug}/reviews`);
  },

  async createProduct(data: {
    title: string;
    description: string;
    price: number;
    discountPrice?: number;
    stock: number;
    categoryId?: string;
    skinType?: string;
    skinConcerns?: string;
    ingredients?: string;
    usageInstructions?: string;
    images?: string[];
    status?: string;
  }) {
    return request<Product>('/api/products', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateProduct(slug: string, data: Partial<Product> & { images?: string[] }) {
    return request<Product>(`/api/products/${slug}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteProduct(slug: string) {
    return request<{ success: boolean }>(`/api/products/${slug}`, { method: 'DELETE' });
  },

  async uploadImage(formData: FormData) {
    return request<{ url: string }>('/api/upload', { method: 'POST', body: formData });
  },

  // ── Saved Addresses ──────────────────────────────────────────────────────

  async getAddresses() {
    const res = await request<SavedAddress[]>('/api/addresses');
    return { data: Array.isArray(res.data) ? res.data : null, error: res.error };
  },

  async createAddress(data: AddressInput) {
    return request<SavedAddress>('/api/addresses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateAddress(id: string, data: Partial<AddressInput>) {
    return request<SavedAddress>(`/api/addresses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async deleteAddress(id: string) {
    return request<{ success: boolean }>(`/api/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // ── Recommendations ──────────────────────────────────────────────────────

  async getRecommendations(limit = 8) {
    return request<{ recommendations: Recommendation[]; personalized: boolean }>(
      `/api/recommendations?limit=${limit}`
    );
  },

  // ── Reviews (new gated endpoint) ─────────────────────────────────────────

  async submitReview(slug: string, data: { rating: number; comment?: string; orderItemId?: string }) {
    return request<{ review: any; message?: string }>(`/api/products/${slug}/reviews`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // ── Categories ───────────────────────────────────────────────────────────

  async getCategories(includeInactive = false) {
    return request<Category[]>(
      `/api/categories${includeInactive ? '?includeInactive=true' : ''}`
    );
  },

  async createCategory(data: { name: string; description?: string }) {
    return request<Category>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateCategory(id: string, data: { name?: string; description?: string; isActive?: boolean; sortOrder?: number }) {
    return request<Category>('/api/categories', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...data }),
    });
  },

  // ── Shops ────────────────────────────────────────────────────────────────

  async getShops(params?: {
    search?: string;
    verified?: boolean;
    category?: string;
    sort?: 'featured' | 'name' | 'newest' | 'products';
  }) {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.verified) q.append('verified', 'true');
    if (params?.category) q.append('category', params.category);
    if (params?.sort) q.append('sort', params.sort);
    const qs = q.toString();
    return request<SellerProfile[]>(`/api/shops${qs ? `?${qs}` : ''}`);
  },

  async getShop(slug: string) {
    return request<SellerProfile>(`/api/shops/${slug}`);
  },

  // ── Server Cart ───────────────────────────────────────────────────────────

  async getCart() {
    return request<ServerCart>('/api/cart');
  },

  // Cart mutations return { success: true }, not a cart. Re-fetch with getCart().
  async addToCart(productId: string, quantity: number) {
    return request<{ success: boolean }>('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity }),
    });
  },

  async updateCartItem(itemId: string, quantity: number) {
    return request<{ success: boolean }>('/api/cart', {
      method: 'PATCH',
      body: JSON.stringify({ itemId, quantity }),
    });
  },

  async removeCartItem(itemId: string) {
    return request<{ success: boolean }>(
      `/api/cart?itemId=${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
    );
  },

  async clearCart() {
    return request<{ success: boolean }>('/api/cart?clear=true', {
      method: 'DELETE',
    });
  },

  // ── Wishlist ─────────────────────────────────────────────────────────────

  async getWishlist(page = 1, limit = 20) {
    const res = await request<PaginatedWishlist | WishlistItem[]>(
      `/api/wishlist?page=${page}&limit=${limit}`
    );
    return { data: extractWishlistItems(res.data), error: res.error };
  },

  async getWishlistPage(page = 1, limit = 20) {
    const res = await request<PaginatedWishlist>(
      `/api/wishlist?page=${page}&limit=${limit}`
    );
    return {
      data: res.data ? extractWishlistItems(res.data) : [],
      total: res.data?.total ?? 0,
      totalPages: res.data ? Math.max(1, Math.ceil(res.data.total / limit)) : 1,
      error: res.error,
    };
  },

  async toggleWishlist(productId: string) {
    return request<{ wishlisted: boolean; message: string }>('/api/wishlist', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    });
  },

  // ── Orders ────────────────────────────────────────────────────────────────

  async getOrders(page = 1, limit = 20) {
    const res = await request<PaginatedOrders | Order[]>(`/api/orders?page=${page}&limit=${limit}`);
    return { data: extractOrders(res.data), error: res.error };
  },

  async getOrdersPage(page = 1, limit = 20) {
    const res = await request<PaginatedOrders>(`/api/orders?page=${page}&limit=${limit}`);
    return {
      data: res.data ? extractOrders(res.data) : [],
      total: res.data?.total ?? 0,
      totalPages: res.data ? Math.max(1, Math.ceil(res.data.total / limit)) : 1,
      error: res.error,
    };
  },

  async getOrder(id: string) {
    return request<Order>(`/api/orders/${id}`);
  },

  async createOrder(
    data: {
      items: { productId: string; quantity: number }[];
      shippingAddress: string;
      contactPhone: string;
      notes?: string;
      paymentMethod: 'cod';
      latitude?: number;
      longitude?: number;
    },
    idempotencyKey: string,
  ) {
    return request<{ order: Order; paymentMethod?: string; message?: string; replay?: boolean }>(
      '/api/orders',
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(data),
      }
    );
  },

  newIdempotencyKey,

  /** Search Nepal addresses via the server-side Nominatim proxy */
  async geocode(query: string) {
    return request<{ results: GeocodeResult[] }>(
      `/api/geocode?q=${encodeURIComponent(query)}`
    );
  },

  /** Resolve coordinates back to an address */
  async reverseGeocode(latitude: number, longitude: number) {
    return request<{ result: GeocodeResult }>(
      `/api/geocode?lat=${latitude}&lon=${longitude}`
    );
  },

  /** Last delivery location the buyer pinned, reused at checkout */
  async getDeliveryLocation() {
    return request<{ location: DeliveryLocation | null }>('/api/delivery-location');
  },

  async saveDeliveryLocation(location: DeliveryLocation) {
    return request<{ location: DeliveryLocation }>('/api/delivery-location', {
      method: 'POST',
      body: JSON.stringify(location),
    });
  },

  /** Cancel a PENDING order */
  async cancelOrder(id: string, reason?: string) {
    return request<Order>(`/api/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'cancel', reason: reason || 'Cancelled by customer' }),
    });
  },

  /** Request a return for a DELIVERED order */
  async requestReturn(id: string, reason: string) {
    return request<Order>(`/api/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'request_return', reason }),
    });
  },

  /** Request a refund for a PAID order that has not been refunded yet */
  async requestRefund(id: string, reason: string) {
    return request<Order>(`/api/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'request_refund', reason }),
    });
  },

  // ── Routines ─────────────────────────────────────────────────────────────

  async getRoutines() {
    const res = await request<{ routines: Routine[] } | Routine[]>('/api/routines');
    return { data: extractRoutines(res.data), error: res.error };
  },

  async createRoutine(data: { name: string; description?: string; template?: boolean }) {
    return request<Routine>('/api/routines', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getRoutine(id: string) {
    return request<Routine>(`/api/routines/${id}`);
  },

  async updateRoutine(id: string, data: { name?: string; description?: string; isArchived?: boolean }) {
    return request<Routine>(`/api/routines/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async deleteRoutine(id: string) {
    return request<{ success: boolean }>(`/api/routines/${id}`, { method: 'DELETE' });
  },

  async addRoutineStep(routineId: string, data: {
    productId: string;
    timeOfDay: 'MORNING' | 'EVENING';
    notes?: string;
  }) {
    return request<Routine>(`/api/routines/${routineId}/steps`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async reorderRoutineSteps(routineId: string, updates: { id: string; stepOrder: number; timeOfDay: 'MORNING' | 'EVENING' }[]) {
    return request<Routine>(`/api/routines/${routineId}/steps`, {
      method: 'PATCH',
      body: JSON.stringify({ updates }),
    });
  },

  async updateRoutineStep(routineId: string, stepId: string, data: { notes?: string; timeOfDay?: 'MORNING' | 'EVENING'; stepOrder?: number }) {
    return request<Routine>(`/api/routines/${routineId}/steps/${stepId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async deleteRoutineStep(routineId: string, stepId: string) {
    return request<Routine>(`/api/routines/${routineId}/steps/${stepId}`, { method: 'DELETE' });
  },

  async completeRoutineStep(routineId: string, stepId: string) {
    return request<{ done: boolean; doneToday: number; total: number }>(`/api/routines/${routineId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ stepId }),
    });
  },

  async getRoutineSuggestions(routineId: string) {
    const res = await request<{ suggestions: any[] }>(`/api/routines/${routineId}/suggestions`);
    // Suggestion rows carry a flat `image`, not the product `images` array.
    const products = (res.data?.suggestions ?? []).map((p) => ({
      ...p,
      images: p.image ? [{ id: p.id, productId: p.id, url: p.image, isPrimary: true }] : [],
    })) as Product[];
    return { data: products, error: res.error };
  },

  // ── Seller Dashboard ──────────────────────────────────────────────────────

  async getSellerProfile() {
    return request<SellerProfile>('/api/seller/profile');
  },

  async updateSellerProfile(data: {
    storeName: string;
    bio?: string;
    logo?: string;
    banner?: string;
    contactEmail?: string;
    phone?: string;
  }) {
    return request<SellerProfile>('/api/seller/profile', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getSellerProducts(params?: { page?: number; limit?: number; status?: string }) {
    const q = new URLSearchParams();
    if (params?.page != null) q.append('page', String(params.page));
    if (params?.limit != null) q.append('limit', String(params.limit));
    if (params?.status) q.append('status', params.status);
    const qs = q.toString();
    const res = await request<PaginatedSellerProducts | Product[]>(`/api/seller/products${qs ? `?${qs}` : ''}`);
    return { data: extractProducts(res.data), error: res.error };
  },

  async getSellerOrders() {
    return request<SellerOrder[]>('/api/seller/orders');
  },

  /** PATCH /api/seller/orders — action: set_status | update_tracking | approve_return | reject_return | approve_refund | reject_refund | mark_refunded */
  async updateSellerOrder(
    orderId: string,
    action: string,
    extra: { status?: string; reason?: string; trackingNumber?: string; carrier?: string } = {},
  ) {
    return request<Partial<SellerOrder>>('/api/seller/orders', {
      method: 'PATCH',
      body: JSON.stringify({ orderId, action, ...extra }),
    });
  },

  // ── Admin Dashboard ───────────────────────────────────────────────────────

  async getAdminStats() {
    return request<import('./types').AdminStats>('/api/admin/stats');
  },

  async getAdminUsers(params?: { search?: string; role?: string; page?: number }) {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.role) q.append('role', params.role);
    if (params?.page != null) q.append('page', String(params.page));
    const qs = q.toString();
    const res = await request<PaginatedUsers | UserSummary[]>(`/api/admin/users${qs ? `?${qs}` : ''}`);
    return { data: extractUsers(res.data), error: res.error };
  },

  async updateAdminUser(data: {
    userId: string;
    role?: string;
    banned?: boolean;
    banReason?: string;
    banExpires?: string;
  }) {
    return request<UserSummary>('/api/admin/users', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getAdminSellers(params?: { page?: number }) {
    const qs = params?.page != null ? `?page=${params.page}` : '';
    const res = await request<PaginatedSellers | SellerProfile[]>(`/api/admin/sellers${qs}`);
    return { data: extractSellers(res.data), error: res.error };
  },

  async verifySeller(sellerId: string, isVerified: boolean) {
    return request<SellerProfile>('/api/admin/sellers', {
      method: 'PATCH',
      body: JSON.stringify({ sellerId, isVerified }),
    });
  },

  async getAdminProducts(params?: { search?: string; status?: string; page?: number }) {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status) q.append('status', params.status);
    if (params?.page != null) q.append('page', String(params.page));
    const qs = q.toString();
    const res = await request<{ products: AdminProduct[]; total: number }>(
      `/api/admin/products${qs ? `?${qs}` : ''}`
    );
    return { data: res.data?.products ?? [], total: res.data?.total ?? 0, error: res.error };
  },

  async updateAdminProduct(data: { productId: string; status?: string; archive?: boolean }) {
    return request<AdminProduct>('/api/admin/products', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getAdminReviews(params?: { search?: string; page?: number }) {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.page != null) q.append('page', String(params.page));
    const qs = q.toString();
    const res = await request<{ reviews: AdminReview[]; total: number }>(
      `/api/admin/reviews${qs ? `?${qs}` : ''}`
    );
    return { data: res.data?.reviews ?? [], total: res.data?.total ?? 0, error: res.error };
  },

  async deleteAdminReview(id: string) {
    return request<{ success: boolean }>(
      `/api/admin/reviews?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  async getAdminOrders(params?: { status?: string; page?: number }) {
    const q = new URLSearchParams();
    if (params?.status) q.append('status', params.status);
    if (params?.page != null) q.append('page', String(params.page));
    const qs = q.toString();
    const res = await request<{ orders: Order[]; total: number } | Order[]>(`/api/admin/orders${qs ? `?${qs}` : ''}`);
    return { data: extractOrders(res.data), error: res.error };
  },

  async updateAdminOrder(orderId: string, data: {
    status?: string;
    paymentStatus?: string;
    refundStatus?: string;
    trackingNumber?: string;
    carrier?: string;
    refundAmount?: number;
    note?: string;
  }) {
    return request<Order>('/api/admin/orders', {
      method: 'PATCH',
      body: JSON.stringify({ orderId, ...data }),
    });
  },

  async getAuditLog(params?: { page?: number; entity?: string }) {
    const q = new URLSearchParams();
    if (params?.page != null) q.append('page', String(params.page));
    const qs = q.toString();
    const res = await request<{ logs: AuditEntry[]; total: number }>(
      `/api/admin/audit${qs ? `?${qs}` : ''}`
    );
    if (res.data) {
      return {
        data: {
          total: res.data.total,
          entries: (res.data.logs ?? []).map((entry) => {
            const [kind, ...rest] = String(entry.target ?? '').split(':');
            const id = rest.join(':');
            return { ...entry, entity: kind || 'system', entityId: id };
          }),
        },
        error: res.error,
        status: res.status,
      };
    }
    return { data: null, error: res.error, status: res.status };
  },

  // ── Push notification device tokens ──────────────────────────────────────

  async registerPushToken(token: string, platform: string) {
    return request<{ ok: boolean }>('/api/push-tokens', {
      method: 'POST',
      body: JSON.stringify({ token, platform }),
    });
  },

  async unregisterPushToken(token?: string) {
    return request<{ ok: boolean; removed?: number }>('/api/push-tokens', {
      method: 'DELETE',
      body: JSON.stringify(token ? { token } : {}),
    });
  },

  // ── AI Chat history ───────────────────────────────────────────────────────

  async getChatSessions() {
    return request<{ sessions: ChatSessionSummary[] }>('/api/chat/sessions');
  },

  async getChatSession(id: string) {
    return request<{ id: string; title: string; messages: ChatHistoryMessage[] }>(
      `/api/chat/sessions/${encodeURIComponent(id)}`
    );
  },

  async deleteChatSession(id: string) {
    return request<{ ok: boolean }>(`/api/chat/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // ── AI Chat (SSE) ─────────────────────────────────────────────────────────

  async streamChatMessage(
    message: string,
    sessionId: string | null | undefined,
    handler: {
      onSession?: (sessionId: string) => void;
      onReasoning?: (text: string) => void;
      onAnswer?: (text: string) => void;
    },
    images?: { mime_type: string; data: string }[],
    signal?: AbortSignal
  ): Promise<{ error: string | null }> {
    try {
      const res = await expoFetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: {
          ...(await getAuthHeaders() as Record<string, string>),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          session_id: sessionId,
          images: images?.length ? images : null,
        }),
        signal,
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        return { error: json?.error || `Request failed with status ${res.status}` };
      }

      if (!res.body) return { error: 'The assistant returned an empty response' };

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamError: string | null = null;

      const handleFrame = (frame: string) => {
        const line = frame.split('\n').find((l) => l.startsWith('data:'));
        if (!line) return;
        let ev: { type?: string; text?: string; session_id?: string };
        try {
          ev = JSON.parse(line.slice(5).trim());
        } catch {
          return;
        }
        if (ev.type === 'session' && ev.session_id) handler.onSession?.(ev.session_id);
        else if (ev.type === 'reasoning' && ev.text) handler.onReasoning?.(ev.text);
        else if (ev.type === 'answer' && ev.text) handler.onAnswer?.(ev.text);
        else if (ev.type === 'error') streamError = ev.text ?? 'Unknown error';
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';
        parts.forEach(handleFrame);
      }
      if (buffer.trim()) handleFrame(buffer);

      return { error: streamError };
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      if (!aborted) console.error('API Error [/api/chat]:', err instanceof Error ? err.name : 'unknown');
      return { error: aborted ? null : 'The connection was interrupted. Please try again.' };
    }
  },
};
