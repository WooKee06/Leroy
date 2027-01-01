import { http } from "./client";
import { compressImage } from "@shared/lib/compressImage";
import type {
  AddressDto,
  AdminAuditLogDto,
  AdminCategoryDto,
  AdminComplaintDto,
  AdminDashboardDto,
  AdminList,
  AdminOrderListDto,
  AdminProductDetailsDto,
  AdminProductDto,
  AdminQuery,
  AdminSellerDetailsDto,
  AdminSellerDto,
  AdminUserDetailsDto,
  AdminUserDto,
  AnalyticsEventInput,
  ComplaintReason,
  CartDto,
  CategoryDto,
  CreateAddressInput,
  CdekCityLookupDto,
  CdekPickupPointLookupDto,
  CreateOrderRequestDto,
  DeliveryQuoteDto,
  DeliveryQuoteRequestDto,
  DeliveryTrackingDto,
  StoreDeliverySettingsDto,
  UpsertStoreDeliverySettingsDto,
  FavoriteDto,
  Order as OrderView,
  OrderEventDto,
  Paginated,
  PaymentView,
  PopularCategoryDto,
  PayoutDto,
  MyReferralsDto,
  PayoutMethodDto,
  PayoutMethodType,
  PayoutMethodsConfigDto,
  PayoutRequestResultDto,
  ReferralPendingDto,
  ReferralRewardsPageDto,
  ProductDto,
  ReviewDto,
  SearchResultDto,
  SellerAnalyticsDto,
  SellerBalanceDto,
  SellerDashboardDto,
  SellerOverviewDto,
  RawSellerOrder,
  StoreDto,
  TopUpConfirmDto,
  TopUpDto,
  TopUpProvider,
  UserDto,
  WalletBalanceDto,
  WalletTransactionsPageDto,
} from "./models";
import { mapOrder, mapSeller, type RawOrder } from "./models";

export interface ProductFilters {
  search?: string;
  categoryId?: string;
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: "popular" | "new" | "priceAsc" | "priceDesc";
  page?: number;
  limit?: number;
}

export const leroyApi = {
  authTelegram(
    initData: string,
    mode?: "login" | "register",
  ): Promise<{ token: string; user: UserDto; isNew?: boolean }> {
    return http.post<{ token: string; user: UserDto; isNew?: boolean }>(
      "/auth/telegram",
      { initData, mode },
    );
  },

  /**
   * Admin-panel login. The backend verifies the Telegram signature and the
   * admin role from the database; a non-admin never receives a token.
   */
  adminTelegram(
    initData: string,
  ): Promise<{ token: string; user: UserDto }> {
    return http.post<{ token: string; user: UserDto }>(
      "/auth/admin/telegram",
      { initData },
    );
  },

  me(): Promise<UserDto> {
    return http.get<UserDto>("/auth/me");
  },

  /**
   * Local development login (backend requires ALLOW_DEV_AUTH=true).
   * В production метод запрещён даже при вызове из консоли: вторая линия
   * защиты после route-level кабинета и 404 на странице бэкенда.
   */
  devAuth(body: {
    role?: "buyer" | "seller" | "admin";
    telegramId?: number;
    firstName?: string;
    username?: string;
  }): Promise<{ token: string; user: UserDto; isNew?: boolean }> {
    if (import.meta.env.PROD) {
      throw new Error("Dev auth is disabled in production");
    }
    return http.post<{ token: string; user: UserDto; isNew?: boolean }>(
      "/auth/dev",
      body,
    );
  },

  // Admin is assigned in the DB only; the client never requests this role.
  updateRole(role: "buyer" | "seller"): Promise<{ token: string; user: UserDto }> {
    return http.patch<{ token: string; user: UserDto }>("/auth/role", { role });
  },

  products(filters: ProductFilters = {}): Promise<Paginated<ProductDto>> {
    return http.get<Paginated<ProductDto>>("/products", filters);
  },

  addresses(): Promise<AddressDto[]> {
    return http.get<AddressDto[]>("/addresses");
  },

  createAddress(dto: CreateAddressInput): Promise<AddressDto> {
    return http.post<AddressDto>("/addresses", dto);
  },

  updateAddress(
    id: string,
    dto: Partial<CreateAddressInput>,
  ): Promise<AddressDto> {
    return http.patch<AddressDto>(`/addresses/${id}`, dto);
  },

  deleteAddress(id: string): Promise<void> {
    return http.delete<void>(`/addresses/${id}`);
  },

  setDefaultAddress(id: string): Promise<AddressDto> {
    return http.post<AddressDto>(`/addresses/${id}/default`);
  },

  product(id: string): Promise<ProductDto> {
    return http.get<ProductDto>(`/products/${id}`);
  },

  categories(): Promise<CategoryDto[]> {
    return http.get<CategoryDto[]>("/categories");
  },

  stores(limit = 20): Promise<Paginated<StoreDto>> {
    return http.get<Paginated<StoreDto>>("/stores", { limit });
  },

  store(id: string): Promise<StoreDto> {
    return http.get<StoreDto>(`/stores/${id}`);
  },

  async storeSummary(id: string) {
    const store = await this.store(id);
    return mapSeller(store);
  },

  storeProducts(
    id: string,
    page = 1,
    limit = 20,
  ): Promise<Paginated<ProductDto>> {
    return http.get<Paginated<ProductDto>>(`/stores/${id}/products`, {
      page,
      limit,
    });
  },

  async myStore(userId?: string): Promise<StoreDto | null> {
    const res = await this.stores(100);
    return userId
      ? (res.items.find((s) => s.ownerId === userId) ?? null)
      : null;
  },

  updateStore(
    id: string,
    dto: {
      name?: string;
      description?: string;
      logoUrl?: string;
      coverUrl?: string;
    },
  ): Promise<StoreDto> {
    return http.patch<StoreDto>(`/stores/${id}`, dto);
  },

  resubmitStore(id: string): Promise<StoreDto> {
    return http.patch<StoreDto>(`/stores/${id}/resubmit`);
  },

  createStore(dto: {
    name: string;
    description?: string;
    logoUrl?: string;
    coverUrl?: string;
    /** Акцепт оферты — обязателен, сервер отклоняет создание без него. */
    offerAccepted: boolean;
    /** Принятая редакция (сервер сверяет с действующей). */
    offerVersion?: string;
  }): Promise<StoreDto> {
    return http.post<StoreDto>("/stores", dto);
  },

  /** Лог акцепта оферты покупателем (страница оплаты). */
  acceptOffer(version: string): Promise<{ ok: boolean; version: string }> {
    return http.post<{ ok: boolean; version: string }>("/offer/accept", {
      version,
    });
  },

  // ── Seller ───────────────────────────────────────────────────────────────

  sellerDashboard(): Promise<SellerDashboardDto> {
    return http.get<SellerDashboardDto>("/seller/dashboard");
  },

  /** One-shot seller landing: store, dashboard stats and products in a single request. */
  sellerOverview(): Promise<SellerOverviewDto> {
    return http.get<SellerOverviewDto>("/seller/overview");
  },

  sellerBalance(): Promise<SellerBalanceDto> {
    return http.get<SellerBalanceDto>("/seller/balance");
  },

  sellerAnalytics(
    period: "day" | "week" | "month" = "month",
  ): Promise<SellerAnalyticsDto> {
    return http.get<SellerAnalyticsDto>("/seller/analytics", { period });
  },

  sellerOrders(): Promise<RawSellerOrder[]> {
    return http.get<RawSellerOrder[]>("/seller/orders");
  },

  sellerOrder(id: string): Promise<RawSellerOrder> {
    return http.get<RawSellerOrder>(`/seller/orders/${id}`);
  },

  updateSellerOrderStatus(
    id: string,
    status: string,
  ): Promise<RawSellerOrder> {
    return http.patch<RawSellerOrder>(`/seller/orders/${id}/status`, {
      status,
    });
  },

  requestPayout(
    amount: number,
    payoutMethodId?: string,
  ): Promise<PayoutRequestResultDto> {
    return http.post<PayoutRequestResultDto>("/seller/payout", {
      amount,
      ...(payoutMethodId ? { payoutMethodId } : {}),
    });
  },

  sellerPayouts(): Promise<PayoutDto[]> {
    return http.get<PayoutDto[]>("/seller/payouts");
  },

  // ── Способы вывода средств ────────────────────────────────────────────────

  getPayoutMethods(): Promise<PayoutMethodsConfigDto> {
    return http.get<PayoutMethodsConfigDto>("/seller/payout-methods");
  },

  createPayoutMethod(body: {
    type: PayoutMethodType;
    holderName?: string;
    /** PAN — только в dev/mock-режиме; в live используется токен виджета. */
    cardNumber?: string;
    /** Синоним карты из формы cardauth ЮKassa. */
    externalToken?: string;
    /** cps_ymAccount — идентификатор пользователя в ЮKassa (330 дней). */
    ymAccount?: string;
    maskedLast4?: string;
    isDefault?: boolean;
  }): Promise<PayoutMethodDto> {
    return http.post<PayoutMethodDto>("/seller/payout-methods", body);
  },

  deletePayoutMethod(id: string): Promise<{ ok: boolean }> {
    return http.delete<{ ok: boolean }>(`/seller/payout-methods/${id}`);
  },

  setDefaultPayoutMethod(
    id: string,
    isDefault: boolean,
  ): Promise<{ id: string; isDefault: boolean }> {
    return http.patch<{ id: string; isDefault: boolean }>(
      `/seller/payout-methods/${id}/default`,
      { isDefault },
    );
  },

  // ── Реферальная система ────────────────────────────────────────────────

  getMyReferrals(): Promise<MyReferralsDto> {
    return http.get<MyReferralsDto>("/referrals/me");
  },

  applyReferralCode(code: string): Promise<{ ok: boolean; referrerName: string | null }> {
    return http.post<{ ok: boolean; referrerName: string | null }>(
      "/referrals/apply",
      { code },
    );
  },

  getReferralPending(): Promise<ReferralPendingDto | null> {
    return http.get<ReferralPendingDto | null>("/referrals/pending");
  },

  getReferralRewards(cursor?: string): Promise<ReferralRewardsPageDto> {
    return http.get<ReferralRewardsPageDto>("/referrals/rewards", {
      ...(cursor ? { cursor } : {}),
    });
  },

  // Restock notification (pre-order when out of stock)

  subscribeRestock(productId: string): Promise<{ ok: boolean }> {
    return http.post<{ ok: boolean }>(`/products/${productId}/notify`);
  },

  unsubscribeRestock(productId: string): Promise<{ ok: boolean }> {
    return http.delete<{ ok: boolean }>(`/products/${productId}/notify`);
  },

  checkRestockSubscription(productId: string): Promise<{ subscribed: boolean }> {
    return http.get<{ subscribed: boolean }>(`/products/${productId}/notify`);
  },

  trackAnalytics(events: AnalyticsEventInput[]): Promise<{ success: boolean }> {
    return http.post<{ success: boolean }>("/analytics/events", { events });
  },

  // ── Admin ────────────────────────────────────────────────────────────────

  adminDashboard(): Promise<AdminDashboardDto> {
    return http.get<AdminDashboardDto>("/admin/dashboard");
  },

  adminOrders(query: AdminQuery = {}): Promise<AdminOrderListDto> {
    return http.get<AdminOrderListDto>("/admin/orders", query);
  },

  adminUpdateOrderStatus(
    id: string,
    status: string,
    reason?: string,
  ): Promise<RawOrder> {
    return http.patch<RawOrder>(`/admin/orders/${id}/status`, { status, reason });
  },

  adminSellers(query: AdminQuery = {}): Promise<AdminList<AdminSellerDto>> {
    return http.get<AdminList<AdminSellerDto>>("/admin/sellers", query);
  },

  adminSeller(id: string): Promise<AdminSellerDetailsDto> {
    return http.get<AdminSellerDetailsDto>(`/admin/sellers/${id}`);
  },

  adminModerateStore(
    id: string,
    dto: { action: string; reason?: string },
  ): Promise<AdminSellerDto> {
    return http.patch<AdminSellerDto>(`/admin/sellers/${id}`, dto);
  },

  adminProducts(query: AdminQuery = {}): Promise<AdminList<AdminProductDto>> {
    return http.get<AdminList<AdminProductDto>>("/admin/products", query);
  },

  adminModerationQueue(
    query: AdminQuery = {},
  ): Promise<AdminList<AdminProductDto>> {
    return http.get<AdminList<AdminProductDto>>(
      "/admin/products/moderation/queue",
      query,
    );
  },

  adminProduct(id: string): Promise<AdminProductDetailsDto> {
    return http.get<AdminProductDetailsDto>(`/admin/products/${id}`);
  },

  adminModerateProduct(
    id: string,
    dto: { action: string; reason?: string; requestedDocuments?: string[] },
  ): Promise<AdminProductDto> {
    return http.patch<AdminProductDto>(`/admin/products/${id}/moderate`, dto);
  },

  adminUsers(query: AdminQuery = {}): Promise<AdminList<AdminUserDto>> {
    return http.get<AdminList<AdminUserDto>>("/admin/users", query);
  },

  adminUser(id: string): Promise<AdminUserDetailsDto> {
    return http.get<AdminUserDetailsDto>(`/admin/users/${id}`);
  },

  adminUpdateUserStatus(id: string, status: "active" | "blocked") {
    return http.patch<AdminUserDto>(`/admin/users/${id}/status`, { status });
  },

  adminUpdateUserRole(id: string, role: "buyer" | "seller") {
    return http.patch<AdminUserDto>(`/admin/users/${id}/role`, { role });
  },

  adminComplaints(
    query: AdminQuery = {},
  ): Promise<AdminList<AdminComplaintDto>> {
    return http.get<AdminList<AdminComplaintDto>>("/admin/complaints", query);
  },

  adminComplaint(id: string): Promise<AdminComplaintDto> {
    return http.get<AdminComplaintDto>(`/admin/complaints/${id}`);
  },

  adminUpdateComplaint(
    id: string,
    dto: {
      status: string;
      resolution?: string;
      productAction?: string;
      storeAction?: string;
    },
  ): Promise<AdminComplaintDto> {
    return http.patch<AdminComplaintDto>(`/admin/complaints/${id}`, dto);
  },

  adminAudit(query: AdminQuery = {}): Promise<AdminList<AdminAuditLogDto>> {
    return http.get<AdminList<AdminAuditLogDto>>("/admin/audit", query);
  },

  adminCategories(): Promise<AdminCategoryDto[]> {
    return http.get<AdminCategoryDto[]>("/admin/categories");
  },

  adminCreateCategory(dto: {
    name: string;
    icon?: string;
    parentId?: string;
    sortOrder?: number;
  }): Promise<AdminCategoryDto> {
    return http.post<AdminCategoryDto>("/admin/categories", dto);
  },

  adminUpdateCategory(
    id: string,
    dto: {
      name?: string;
      icon?: string;
      parentId?: string;
      isActive?: boolean;
      sortOrder?: number;
    },
  ): Promise<AdminCategoryDto> {
    return http.patch<AdminCategoryDto>(`/admin/categories/${id}`, dto);
  },

  adminDeleteCategory(id: string): Promise<{ success: boolean }> {
    return http.delete<{ success: boolean }>(`/admin/categories/${id}`);
  },

  createComplaint(dto: {
    targetType: "product" | "store";
    targetId: string;
    reason: ComplaintReason;
    comment?: string;
  }): Promise<AdminComplaintDto> {
    return http.post<AdminComplaintDto>("/complaints", dto);
  },

  upload(file: File): Promise<{
    url: string;
    originalName: string;
    size: number;
    mimetype: string;
  }> {
    // Все картинки жмутся на клиенте до отправки: длинная сторона ≤1600px,
    // webp с fallback. Иначе «сырые» фото по 10+ МБ умирают на слабых
    // сетях/прокси ещё до того, как сервер их увидит.
    return compressImage(file).then((optimized) => {
      const form = new FormData();
      form.append("file", optimized);
      return http.postForm<{
        url: string;
        originalName: string;
        size: number;
        mimetype: string;
      }>("/upload", form);
    });
  },

  createProduct(dto: {
    name: string;
    price: number;
    description?: string;
    categoryId?: string;
    images?: string[];
    stock?: number;
    oldPrice?: number;
    tags?: string[];
    attributes?: Array<{ name: string; value: string }>;
    variants?: Array<{
      type: "size" | "color";
      value: string;
      hex?: string;
      stock?: number;
      price?: number;
    }>;
    weightG?: number;
    lengthCm?: number;
    widthCm?: number;
    heightCm?: number;
  }): Promise<ProductDto> {
    return http.post<ProductDto>("/products", dto);
  },

  updateProduct(
    id: string,
    dto: Partial<{
      name: string;
      price: number;
      description?: string;
      categoryId?: string;
      images?: string[];
      stock?: number;
      oldPrice?: number;
      tags?: string[];
      attributes?: Array<{ name: string; value: string }>;
      variants?: Array<{
        type: "size" | "color";
        value: string;
        hex?: string;
        stock?: number;
        price?: number;
      }>;
      weightG?: number;
      lengthCm?: number;
      widthCm?: number;
      heightCm?: number;
    }>,
  ): Promise<ProductDto> {
    return http.patch<ProductDto>(`/products/${id}`, dto);
  },

  resubmitProduct(id: string): Promise<ProductDto> {
    return http.patch<ProductDto>(`/products/${id}/resubmit`);
  },

  deleteProduct(id: string): Promise<{ success: boolean }> {
    return http.delete<{ success: boolean }>(`/products/${id}`);
  },

  search(query: string, page = 1, limit = 20): Promise<SearchResultDto> {
    return http.get<SearchResultDto>("/search", { q: query, page, limit });
  },

  /** Trending search queries shown as hint chips. */
  searchTrending(): Promise<string[]> {
    return http.get<string[]>("/search/trending");
  },

  /** Categories with product counts for the search hints panel. */
  searchPopularCategories(): Promise<PopularCategoryDto[]> {
    return http.get<PopularCategoryDto[]>("/search/popular-categories");
  },


  reviews(
    productId: string,
    page = 1,
    limit = 20,
  ): Promise<Paginated<ReviewDto>> {
    return http.get<Paginated<ReviewDto>>(`/products/${productId}/reviews`, {
      page,
      limit,
    });
  },

  cart(): Promise<CartDto[]> {
    return http.get<CartDto[]>("/cart");
  },

  addToCart(dto: {
    productId: string;
    quantity?: number;
    selectedSize?: string;
    selectedColor?: string;
  }): Promise<CartDto> {
    return http.post<CartDto>("/cart/items", dto);
  },

  updateCartItem(id: string, quantity: number): Promise<CartDto | null> {
    return http.patch<CartDto | null>(`/cart/items/${id}`, { quantity });
  },

  removeCartItem(id: string): Promise<void> {
    return http.delete<void>(`/cart/items/${id}`);
  },

  clearCart(): Promise<void> {
    return http.delete<void>("/cart");
  },

  favorites(): Promise<Paginated<FavoriteDto>> {
    return http.get<Paginated<FavoriteDto>>("/favorites", {
      type: "products",
      limit: 100,
    });
  },

  toggleFavorite(productId: string): Promise<{ isFavorite: boolean }> {
    return http.post<{ isFavorite: boolean }>("/favorites/toggle", {
      productId,
    });
  },

  createOrder(
    dto: CreateOrderRequestDto,
    idempotencyKey?: string,
  ): Promise<OrderView> {
    return http
      .post<RawOrder>(
        "/orders",
        dto,
        idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
      )
      .then((order) => mapOrder(order));
  },

  myOrders(): Promise<OrderView[]> {
    return http
      .get<RawOrder[]>("/orders")
      .then((orders) => orders.map((order) => mapOrder(order)));
  },

  order(id: string): Promise<OrderView> {
    return http
      .get<RawOrder>(`/orders/${id}`)
      .then((order) => mapOrder(order));
  },

  /** Append-only order timeline (created → paid → … → delivered/cancelled). */
  orderEvents(id: string): Promise<OrderEventDto[]> {
    return http.get<OrderEventDto[]>(`/orders/${id}/events`);
  },

  /** Buyer cancels before shipment: server refunds the wallet and restocks. */
  cancelOrder(id: string, reason?: string): Promise<OrderView> {
    return http
      .post<RawOrder>(`/orders/${id}/cancel`, reason ? { reason } : {})
      .then((order) => mapOrder(order));
  },

  // ── Delivery ───────────────────────────────────────────────────────────

  /**
   * Server-side CDEK quote. The server reads cart from DB and returns
   * per-seller options with signed quoteId tokens.
   */
  deliveryQuote(dto: DeliveryQuoteRequestDto): Promise<DeliveryQuoteDto> {
    return http.post<DeliveryQuoteDto>("/delivery/quote", dto);
  },

  /** Legacy single-shipment tracking; prefer deliveryTrackAll. */
  deliveryTrack(orderId: string): Promise<DeliveryTrackingDto | null> {
    return http.get<DeliveryTrackingDto | null>(`/delivery/track/${orderId}`);
  },

  /** All shipments for an order (one per seller). */
  deliveryTrackAll(orderId: string): Promise<DeliveryTrackingDto[]> {
    return http.get<DeliveryTrackingDto[]>(`/delivery/track/${orderId}/all`);
  },

  cdekCities(query: string, size = 20): Promise<CdekCityLookupDto[]> {
    return http.get<CdekCityLookupDto[]>("/cdek/cities", { query, size });
  },

  cdekPickupPoints(
    cityCode: number,
    size = 30,
  ): Promise<CdekPickupPointLookupDto[]> {
    return http.get<CdekPickupPointLookupDto[]>("/cdek/pickup-points", {
      cityCode,
      size,
    });
  },

  // ── Store delivery settings ────────────────────────────────────────────

  storeDeliverySettings(
    storeId: string,
  ): Promise<StoreDeliverySettingsDto | null> {
    return http.get<StoreDeliverySettingsDto | null>(
      `/stores/${storeId}/delivery-settings`,
    );
  },

  upsertStoreDeliverySettings(
    storeId: string,
    dto: UpsertStoreDeliverySettingsDto,
  ): Promise<StoreDeliverySettingsDto> {
    return http.patch<StoreDeliverySettingsDto>(
      `/stores/${storeId}/delivery-settings`,
      dto,
    );
  },

  pay(
    order: OrderView,
    provider: "balance" | "mock" | "stars" | "yookassa" = "balance",
    contact?: { email?: string; phone?: string },
  ): Promise<PaymentView> {
    return http.post<PaymentView>("/payments", {
      orderId: order.id,
      provider,
      ...(provider === "yookassa" && contact?.email
        ? { email: contact.email }
        : {}),
      ...(provider === "yookassa" && contact?.phone
        ? { phone: contact.phone }
        : {}),
    });
  },

  paymentStatus(id: string): Promise<PaymentView> {
    return http.get<PaymentView>(`/payments/${id}/status`);
  },

  paymentCancel(id: string): Promise<PaymentView> {
    return http.post<PaymentView>(`/payments/${id}/cancel`);
  },

  // ── Wallet / balance ───────────────────────────────────────────────────

  wallet(): Promise<WalletBalanceDto> {
    return http.get<WalletBalanceDto>("/wallet");
  },

  walletTransactions(params: {
    limit?: number;
    cursor?: string;
  } = {}): Promise<WalletTransactionsPageDto> {
    return http.get<WalletTransactionsPageDto>("/wallet/transactions", params);
  },

  topUp(id: string): Promise<TopUpDto> {
    return http.get<TopUpDto>(`/wallet/topup/${id}`);
  },

  createTopUp(
    amount: number,
    provider: TopUpProvider = "yookassa",
    contact?: { email?: string; phone?: string },
  ): Promise<TopUpDto> {
    return http.post<TopUpDto>("/wallet/topup", {
      amount,
      provider,
      ...(contact?.email ? { email: contact.email } : {}),
      ...(contact?.phone ? { phone: contact.phone } : {}),
    });
  },

  confirmTopUp(id: string): Promise<TopUpConfirmDto> {
    return http.post<TopUpConfirmDto>(`/wallet/topup/${id}/confirm`);
  },

  createReview(dto: {
    productId: string;
    rating: number;
    text?: string;
    images?: string[];
  }): Promise<ReviewDto> {
    return http.post<ReviewDto>("/reviews", dto);
  },

  myReviews(): Promise<ReviewDto[]> {
    return http.get<ReviewDto[]>("/reviews/mine");
  },
};
