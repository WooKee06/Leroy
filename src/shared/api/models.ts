export interface ProductSize {
  name: string;
  /** Есть ли остаток на этом размере — без него кнопка гасится. */
  available: boolean;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  images: string[];
  category: string;
  seller: Seller;
  rating: number;
  reviewCount: number;
  description: string;
  sizes?: ProductSize[];
  colors?: { name: string; hex: string; image?: string }[];
  isNew?: boolean;
  isFeatured?: boolean;
  /** Остаток на складе. */
  stock?: number;
  /** Товар изготавливается на заказ. */
  isMadeToOrder?: boolean;
  /** Срок изготовления в днях. */
  productionDays?: number | null;
  /** Характеристики, заполненные продавцом. */
  attributes?: ProductAttribute[];
}

export interface Seller {
  id: string;
  ownerId?: string;
  name: string;
  avatar: string;
  cover?: string;
  logo?: string;
  verified: boolean;
  moderationStatus?: StoreModerationStatus;
  moderationReason?: string | null;
  rating: number;
  productCount: number;
  orderCount: number;
  description: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  /** Базовые поля характеристик категории — подставляются в форму товара. */
  baseAttributes?: string[];
}

/** Пара «имя — значение» характеристики товара (заполняет продавец). */
export interface ProductAttribute {
  name: string;
  value: string;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
}

export interface CartItem {
  cartItemId: string;
  product: Product;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface OrderItemView {
  id: string;
  productId?: string;
  name: string;
  imageUrl?: string;
  price: number;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface Order {
  id: string;
  orderNumber: number;
  status: string;
  total: number;
  deliveryAddress?: string;
  deliveryMethod?: string;
  /** Delivery cost charged for this order (server-computed). */
  deliveryPrice?: number;
  deliveryProvider?: string;
  deliveryTariff?: string;
  /** Snapshot of the selected CDEK pickup point. */
  pickupCode?: string;
  pickupAddress?: string;
  trackingNumber?: string;
  deliveryStatus?: string;
  paymentMethod?: string;
  paidAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelReason?: string;
  createdAt: string;
  items: OrderItemView[];
  stores: string[];
}

export interface RawOrder {
  id: string;
  orderNumber: number;
  status: string;
  total: number | string;
  deliveryAddress?: string;
  deliveryMethod?: string;
  deliveryPrice?: number | string;
  deliveryProvider?: string;
  deliveryTariff?: string;
  pickupCode?: string;
  pickupAddress?: string;
  trackingNumber?: string;
  deliveryStatus?: string;
  paymentMethod?: string;
  paidAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelReason?: string;
  createdAt?: string;
  user?: UserDto;
  sellerOrders?: {
    store?: StoreDto;
    items?: {
      id: string;
      productId?: string;
      name: string;
      imageUrl?: string;
      price: number | string;
      quantity: number;
      selectedSize?: string;
      selectedColor?: string;
    }[];
  }[];
}

export interface CartSummary {
  items: CartItem[];
  subtotal: number;
  delivery: number;
  total: number;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  /** Базовые поля характеристик категории (цвет/производитель/страна...). */
  baseAttributes?: string[];
}

/** Category with usage stats from GET /api/search/popular-categories. */
export interface PopularCategoryDto extends CategoryDto {
  productCount?: string | number;
}

export interface StoreDto {
  id: string;
  /** Present only in owner/admin preview responses. */
  ownerId?: string;
  name: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  coverUrl?: string;
  isVerified?: boolean;
  moderationStatus?: StoreModerationStatus;
  moderationReason?: string | null;
  rating?: number | string;
  reviewCount?: number;
  productCount?: number;
  orderCount?: number | string;
  isActive?: boolean;
  processingTime?: string;
  deliveryMethods?: string[];
  deliveryPrice?: number | string;
}

export interface ProductVariantDto {
  id: string;
  productId: string;
  type: "size" | "color";
  value: string;
  hex?: string;
  /** Фото варианта: свотч с реальным видом товара (бэкенд отдаёт с 2026). */
  imageUrl?: string;
  stock: number;
  price?: number | string;
}

export interface ProductDto {
  id: string;
  storeId: string;
  store?: StoreDto;
  categoryId?: string;
  category?: CategoryDto;
  name: string;
  slug: string;
  description?: string;
  price: number | string;
  oldPrice?: number | string | null;
  images: string[];
  stock: number;
  isActive: boolean;
  isFeatured?: boolean;
  /** Товар изготавливается на заказ. */
  isMadeToOrder?: boolean;
  /** Срок изготовления в днях. */
  productionDays?: number | null;
  /** Present in seller/admin previews; never in public catalog responses. */
  moderationStatus?: ProductModerationStatus;
  moderationReason?: string | null;
  rating?: number | string;
  reviewCount?: number;
  salesCount?: number;
  tags?: string[];
  /** Характеристики: базовые поля категории + любые свои. */
  attributes?: ProductAttribute[];
  variants?: ProductVariantDto[];
  /** Weight and dimensions used by delivery quotes. */
  weightG?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  createdAt?: string;
}

export interface AddressDto {
  id: string;
  label: "home" | "work" | "other";
  city: string;
  street: string;
  house: string;
  apartment?: string;
  entrance?: string;
  floor?: string;
  intercom?: string;
  postalCode?: string;
  comment?: string;
  isDefault: boolean;
  recipientName: string;
  phone: string;
  region?: string;
}

/** Тело запроса на создание адреса: сервер сам выдаёт id и решает про isDefault. */
export type CreateAddressInput = Omit<AddressDto, "id" | "isDefault"> & {
  isDefault?: boolean;
};

export interface UserDto {
  id: string;
  telegramId: string;
  username?: string;
  firstName: string;
  lastName?: string;
  avatarUrl?: string;
  role: "buyer" | "seller" | "admin";
}

export interface CartDto {
  id: string;
  userId: string;
  productId: string;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  storeId: string;
  product: ProductDto;
  store?: StoreDto;
}

export interface FavoriteDto {
  id: string;
  userId: string;
  productId?: string;
  storeId?: string;
  product?: ProductDto;
  store?: StoreDto;
  createdAt?: string;
}

export interface ReviewDto {
  id: string;
  userId: string;
  productId: string;
  storeId: string;
  rating: number;
  text?: string;
  images?: string[];
  createdAt?: string;
  user?: {
    id: string;
    firstName: string;
    lastName?: string;
    avatarUrl?: string;
  };
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SearchResultDto {
  products: ProductDto[];
  stores: StoreDto[];
  categories: {
    id: string;
    name: string;
    slug: string;
    icon: string;
    productCount: string;
  }[];
  totalProducts: number;
  totalStores: number;
  page: number;
  limit: number;
  totalPages: number;
}

import { imageUrlWithCacheBust } from "@shared/api/client";
import {
  DEFAULT_STORE_AVATAR,
  DEFAULT_STORE_COVER,
} from "@shared/lib/placeholders";

const EMPTY_SELLER: Seller = {
  id: "",
  name: "Магазин",
  avatar: DEFAULT_STORE_AVATAR,
  cover: DEFAULT_STORE_COVER,
  verified: false,
  rating: 0,
  productCount: 0,
  orderCount: 0,
  description: "",
};

export function mapSeller(store?: StoreDto | null): Seller {
  if (!store) return { ...EMPTY_SELLER };
  return {
    id: store.id,
    ownerId: store.ownerId,
    name: store.name,
    avatar: store.logoUrl ?? store.coverUrl ?? DEFAULT_STORE_AVATAR,
    cover: store.coverUrl ?? DEFAULT_STORE_COVER,
    logo: store.logoUrl,
    verified: !!store.isVerified,
    moderationStatus: store.moderationStatus,
    moderationReason: store.moderationReason,
    rating: Number(store.rating ?? 0),
    productCount: store.productCount ?? 0,
    orderCount: Number(store.orderCount ?? 0),
    description: store.description ?? "",
  };
}

export function mapCategory(category?: CategoryDto | null): string {
  return category?.slug ?? category?.id ?? "";
}

export function mapProduct(
  product: ProductDto,
  fallbackSeller?: Seller,
): Product {
  const price = Number(product.price ?? 0);
  const originalPrice =
    product.oldPrice !== undefined && product.oldPrice !== null
      ? Number(product.oldPrice)
      : undefined;
  const seller = product.store
    ? mapSeller(product.store)
    : (fallbackSeller ?? { ...EMPTY_SELLER });

  const sizes = (product.variants ?? [])
    .filter((v) => v.type === "size")
    .map((v) => ({ name: v.value, available: (v.stock ?? 0) > 0 }));
  const colors = (product.variants ?? [])
    .filter((v) => v.type === "color")
    .map((v) => ({
      name: v.value,
      hex: v.hex ?? "#CCCCCC",
      // Картинка варианта: свотч показывает реальный вид, а не только hex.
      image: v.imageUrl
        ? imageUrlWithCacheBust(v.imageUrl, product.createdAt)
        : undefined,
    }));

  return {
    id: product.id,
    name: product.name,
    price,
    originalPrice,
    image: imageUrlWithCacheBust(product.images?.[0], product.createdAt),
    images: (product.images ?? []).map((img) =>
      imageUrlWithCacheBust(img, product.createdAt),
    ),
    category: mapCategory(product.category),
    seller,
    rating: Number(product.rating ?? 0),
    reviewCount: product.reviewCount ?? 0,
    description: product.description ?? "",
    attributes: product.attributes ?? [],
    sizes: sizes.length > 0 ? sizes : undefined,
    colors: colors.length > 0 ? colors : undefined,
    isNew: !!product.tags?.includes("new"),
    isFeatured: !!product.isFeatured,
    stock: Number(product.stock ?? 0),
    isMadeToOrder: product.isMadeToOrder ?? false,
    productionDays: product.productionDays ?? null,
  };
}

export function mapCartItem(item: CartDto): CartItem {
  const seller = item.store ? mapSeller(item.store) : undefined;
  return {
    cartItemId: item.id,
    product: mapProduct(item.product || ({} as ProductDto), seller),
    quantity: item.quantity,
    selectedSize: item.selectedSize,
    selectedColor: item.selectedColor,
  };
}

export function mapReview(review: ReviewDto): Review {
  const fullName = [review.user?.firstName, review.user?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return {
    id: review.id,
    author: fullName || "Покупатель",
    rating: review.rating,
    text: review.text ?? "",
    date: formatDate(review.createdAt),
  };
}

export function mapFavoriteProduct(favorite: FavoriteDto): Product | undefined {
  if (!favorite.product) return undefined;
  const seller = favorite.product.store
    ? mapSeller(favorite.product.store)
    : undefined;
  return mapProduct(favorite.product, seller);
}

export function mapOrder(order: RawOrder): Order {
  const sellerOrders = order.sellerOrders ?? [];
  const items = sellerOrders.flatMap((so) =>
    (so.items ?? []).map((i) => ({
      id: i.id,
      productId: i.productId,
      name: i.name,
      imageUrl: imageUrlWithCacheBust(i.imageUrl, order.createdAt),
      price: Number(i.price),
      quantity: i.quantity,
      selectedSize: i.selectedSize,
      selectedColor: i.selectedColor,
    })),
  );
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    total: Number(order.total),
    deliveryAddress: order.deliveryAddress,
    deliveryMethod: order.deliveryMethod,
    deliveryPrice:
      order.deliveryPrice === undefined
        ? undefined
        : Number(order.deliveryPrice),
    deliveryProvider: order.deliveryProvider,
    deliveryTariff: order.deliveryTariff,
    pickupCode: order.pickupCode,
    pickupAddress: order.pickupAddress,
    trackingNumber: order.trackingNumber,
    deliveryStatus: order.deliveryStatus,
    paymentMethod: order.paymentMethod,
    paidAt: order.paidAt,
    shippedAt: order.shippedAt,
    deliveredAt: order.deliveredAt,
    cancelReason: order.cancelReason,
    createdAt: order.createdAt ?? "",
    items,
    stores: sellerOrders.map((so) => so.store?.name ?? "Магазин"),
  };
}

function formatDate(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
  }).format(date);
}

export type PaymentStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"
  | "expired"
  | "refunded";

export type PaymentProvider = "mock" | "stars" | "balance" | "yookassa";

export interface PaymentView {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  amount: number;
  currency: string;
  status: PaymentStatus;
  expiresAt?: string;
  /** Redirect URL for an external payment that still needs confirmation. */
  confirmationUrl?: string;
}

// ── Wallet ────────────────────────────────────────────────────────────────

export interface WalletBalanceDto {
  available: number;
  hold: number;
  currency: string;
}

export type WalletTransactionType =
  | "topup"
  | "purchase"
  | "refund"
  | "payout"
  | "commission"
  | "bonus"
  | "adjustment";

export type WalletTransactionStatus =
  | "pending"
  | "completed"
  | "failed"
  | "reversed";

export type WalletReferenceType =
  | "order"
  | "payment"
  | "topup"
  | "refund"
  | "payout"
  | null;

export interface WalletTransactionDto {
  id: string;
  type: WalletTransactionType;
  /** Signed amount: positive = money in, negative = money out. */
  amount: number;
  balanceAfter: number;
  status: WalletTransactionStatus;
  referenceType?: WalletReferenceType;
  referenceId?: string | null;
  meta?: Record<string, unknown> | null;
  createdAt: string;
}

export interface WalletTransactionsPageDto {
  items: WalletTransactionDto[];
  nextCursor: string | null;
  hasMore: boolean;
}

export type TopUpProvider = "manual" | "stars" | "card" | "yookassa";
export type TopUpStatus = "pending" | "completed" | "failed" | "expired";

export interface TopUpDto {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  provider: TopUpProvider;
  status: TopUpStatus;
  externalId?: string | null;
  /** Redirect URL for a YooKassa top-up that still needs confirmation. */
  confirmationUrl?: string | null;
  failureReason?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface TopUpConfirmDto {
  topUp: TopUpDto;
  transaction: WalletTransactionDto;
}

// ── Seller dashboard / analytics / orders ─────────────────────────────────

export interface SellerDashboardDto {
  totalSales: number | string;
  totalOrders: number;
  totalProducts: number;
  rating: number | string;
  totalEarned: number | string;
  totalPayouts: number | string;
  balance: number | string;
  productViews: number;
  recentOrders: RawSellerOrder[];
}

export interface SellerOverviewDto {
  store: StoreDto;
  dashboard: SellerDashboardDto;
  products: Paginated<ProductDto>;
  /** False until the seller enabled CDEK sender settings. */
  deliveryConfigured?: boolean;
}

export interface SellerBalanceDto {
  available: number | string;
  pending: number | string;
  totalEarned: number | string;
  totalCommission: number | string;
  recentTransactions: RawSellerOrder[];
  recentPayouts: PayoutDto[];
}

export type PayoutMethodType = "bank_card" | "yoo_money" | "sbp";

/** Способ вывода: наружу отдаётся только маска, PAN не покидает шлюз. */
export interface PayoutMethodDto {
  id: string;
  storeId: string;
  type: PayoutMethodType;
  holderName: string | null;
  maskedNumber: string;
  isDefault: boolean;
  createdAt: string;
  /** cps_ymAccount — идентификатор пользователя в ЮKassa. */
  ymAccount?: string | null;
}

/** GET /seller/payout-methods: список + конфиг привязки (виджет ЮKassa). */
export interface PayoutMethodsConfigDto {
  items: PayoutMethodDto[];
  /**
   * mock: привязка карты по номеру (e2e/dev);
   * live: привязка через виджет ЮKassa;
   * unconfigured: шлюз выплат ещё не настроен платформой —
   * привязка карты недоступна, доступен кошелёк ЮMoney.
   */
  mode: "mock" | "live" | "unconfigured";
  /** agentId шлюза выплат — публичное значение для инициализации виджета. */
  gatewayId: string;
}

export interface PayoutRequestResultDto extends PayoutDto {
  /** Итог авто-отправки в шлюз (у старых серверов поле отсутствует). */
  autoPayout?: {
    state: "sent" | "manual" | "skipped";
    message?: string;
  };
}

export interface PayoutDto {
  id: string;
  storeId: string;
  amount: number | string;
  status: "pending" | "processing" | "completed" | "failed";
  failureReason?: string | null;
  createdAt: string;
}

export interface TopProductDto {
  name: string;
  sales: number;
  revenue: number | string;
}

export interface SellerAnalyticsDto {
  views: number;
  productViews: number;
  addToCart: number;
  orders: number;
  conversion: number;
  revenue: number | string;
  topProducts: TopProductDto[];
}

export interface RawSellerOrder {
  id: string;
  orderId: string;
  status: string;
  subtotal: number | string;
  commission: number | string;
  sellerEarnings: number | string;
  createdAt: string;
  order?: RawOrder;
  store?: StoreDto;
  items?: SellerOrderItemDto[];
}

export interface SellerOrderItemDto {
  id: string;
  productId?: string;
  name: string;
  imageUrl?: string;
  price: number | string;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface AnalyticsEventInput {
  type: "product_view" | "add_to_cart" | "checkout_started" | "purchase";
  productId?: string;
  orderId?: string;
  amount?: number;
  metadata?: Record<string, unknown>;
}

// ── Admin ─────────────────────────────────────────────────────────────────

export type ProductModerationStatus =
  | "draft"
  | "pending_review"
  | "under_review"
  | "approved"
  | "rejected"
  | "blocked"
  | "archived";

export type StoreModerationStatus =
  | "pending"
  | "under_review"
  | "verified"
  | "rejected"
  | "blocked";

export type ComplaintStatus = "new" | "under_review" | "resolved" | "rejected";

export type ComplaintReason =
  | "prohibited"
  | "fake"
  | "scam"
  | "mismatch"
  | "missing_docs"
  | "copyright"
  | "other";

export type ProductModerationAction =
  | "approve"
  | "reject"
  | "block"
  | "request_docs"
  | "return_to_draft"
  | "archive";

export type StoreModerationAction =
  | "verify"
  | "reject"
  | "block"
  | "unblock"
  | "request_docs"
  | "unverify";

export interface AdminList<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminAuditLogDto {
  id: string;
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  reason?: string | null;
  data?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminDashboardDto {
  totalUsers: number;
  totalSellers: number;
  activeSellers: number;
  totalProducts: number;
  pendingProducts: number;
  blockedProducts: number;
  newComplaints: number;
  totalOrders: number;
  pendingStores?: number;
  totalRevenue: number | string;
  recentOrders?: RawOrder[];
  recentComplaints?: AdminComplaintDto[];
  recentProducts?: AdminProductDto[];
  recentSellers?: AdminSellerDto[];
  recentAudit?: AdminAuditLogDto[];
}

/** Store as returned by admin endpoints — includes moderation fields. */
export interface AdminSellerDto extends StoreDto {
  moderationStatus?: StoreModerationStatus;
  moderationReason?: string | null;
  moderatedAt?: string | null;
  owner?: UserDto;
  createdAt?: string;
}

export interface AdminProductDto extends ProductDto {
  moderationStatus?: ProductModerationStatus;
  moderationReason?: string | null;
  moderatedAt?: string | null;
  createdAt?: string;
}

export interface AdminUserDto extends UserDto {
  status?: "active" | "blocked";
  createdAt?: string;
  orderCount?: number;
}

export interface AdminComplaintDto {
  id: string;
  reporterId: string;
  reporter?: UserDto;
  targetType: "product" | "store" | "review" | "user";
  targetId: string;
  reason: ComplaintReason;
  comment?: string | null;
  status: ComplaintStatus;
  resolution?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  history?: AdminAuditLogDto[];
}

export interface AdminOrderListDto extends AdminList<RawOrder> {}

export interface AdminSellerOrderView {
  id: string;
  status: string;
  subtotal: number | string;
  sellerEarnings?: number | string;
  createdAt?: string;
  order?: RawOrder;
}

export interface AdminSellerDetailsDto {
  store: AdminSellerDto;
  products: AdminProductDto[];
  productCount: number;
  complaintCount: number;
  orders: AdminSellerOrderView[];
  moderationHistory: AdminAuditLogDto[];
}

export interface AdminProductDetailsDto {
  product: AdminProductDto;
  history: AdminAuditLogDto[];
  complaints: AdminComplaintDto[];
}

export interface AdminUserDetailsDto {
  user: AdminUserDto;
  orders: RawOrder[];
  stores: AdminSellerDto[];
  complaints: AdminComplaintDto[];
  audit: AdminAuditLogDto[];
}

export interface AdminCategoryDto extends CategoryDto {
  isActive?: boolean;
  sortOrder?: number;
  parentId?: string | null;
}

export interface AdminQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  entity?: string;
  action?: string;
  role?: string;
  categoryId?: string;
  storeId?: string;
  dateFrom?: string;
  dateTo?: string;
  targetId?: string;
  targetType?: string;
  moderationStatus?: ProductModerationStatus;
}

// ── Delivery ──────────────────────────────────────────────────────────────

export type DeliveryKindDto = "pickup_point" | "postamat" | "courier";
export type DeliveryModeDto = "COURIER" | "PVZ" | "POSTAMAT";

export interface DeliveryQuoteItemDto {
  productId: string;
  quantity: number;
}

/**
 * Request for POST /api/delivery/quote.
 * Server reads cart from DB; client sends only destination/pickup.
 */
export interface DeliveryQuoteRequestDto {
  toCityCode?: number;
  toCityName?: string;
  pickupPointCode?: string;
  pickupPointAddress?: string;
  /** Legacy aliases accepted during rollout. */
  city?: string;
  cityCode?: number;
  subtotal?: number;
  items?: DeliveryQuoteItemDto[];
}

export interface DeliveryQuoteOptionDto {
  /** Seller this option belongs to. */
  storeId?: string;
  mode?: DeliveryModeDto;
  kind: DeliveryKindDto;
  tariffCode?: number;
  tariffName?: string;
  cost?: number;
  minDays?: number;
  maxDays?: number;
  pickupPointCode?: string | null;
  pickupPointAddress?: string | null;
  id: string;
  provider: string;
  title?: string;
  price: number;
  currency?: string;
  eta?: string;
  /** Signed server quote token; send back unchanged in deliveryQuotes[]. */
  quoteId?: string;
  fallback?: boolean;
}

export interface DeliverySellerQuoteDto {
  storeId: string;
  storeName: string;
  senderCityCode: number;
  senderSource: "store" | "default";
  subtotal: number;
  weightG: number;
  options: DeliveryQuoteOptionDto[];
  fallback: boolean;
  fallbackReason?: string;
  /** Store ships itself but never configured sender settings — no options. */
  unconfigured?: boolean;
}

export interface DeliveryQuoteDto {
  currency?: string;
  subtotal?: number;
  weightG?: number;
  /** Flattened options of all sellers (legacy convenience). */
  options: DeliveryQuoteOptionDto[];
  /** Per-seller groups; checkout must pick one option per seller. */
  sellers?: DeliverySellerQuoteDto[];
  fallback?: boolean;
  fallbackReason?: string;
  city?: string;
  cityCode?: number;
  expiresAt?: string;
}

export interface DeliveryQuoteSelectionDto {
  storeId: string;
  quoteId: string;
  tariffCode?: number;
  pickupCode?: string | null;
}

export interface DeliveryBreakdownEntryDto {
  storeId: string;
  price: number;
  quoteId?: string;
  tariffCode?: number;
  mode?: DeliveryModeDto | string;
  cityCode?: number;
  pickupCode?: string | null;
}

export interface CreateOrderRequestDto {
  deliveryAddress: string;
  deliveryMethod: string;
  paymentMethod?: string;
  deliveryProvider?: string;
  deliveryTariff?: string;
  pickupAddress?: string;
  pickupCode?: string;
  deliveryPrice?: number;
  deliveryCityCode?: number;
  /** Legacy single-seller flow. */
  deliveryQuoteId?: string;
  /** Multi-seller flow: one signed quote per seller. */
  deliveryQuotes?: DeliveryQuoteSelectionDto[];
  idempotencyKey?: string;
}

export type OrderEventType =
  | "created"
  | "paid"
  | "accepted"
  | "preparing"
  | "ready_for_delivery"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancelled";

export interface OrderEventDto {
  id: string;
  orderId: string;
  type: OrderEventType;
  actorId?: string | null;
  actorRole?: string | null;
  data?: Record<string, unknown> | null;
  createdAt: string;
}

export interface DeliveryTrackEventDto {
  code?: string;
  name: string;
  status?: string;
  date: string;
  city?: string;
}

export interface DeliveryTrackingDto {
  id?: string;
  orderId: string;
  sellerOrderId?: string;
  status?: string;
  provider: string;
  cdekOrderUuid?: string | null;
  cdekOrderNumber?: string | null;
  trackingNumber?: string | null;
  tariffCode?: number | null;
  deliveryMode?: DeliveryModeDto | string | null;
  senderCityCode?: number | null;
  receiverCityCode?: number | null;
  cost?: string | number | null;
  cdekStatus?: string | null;
  cdekHistory?: unknown[] | null;
  statusLabel?: string;
  pickupCode?: string;
  pickupAddress?: string;
  events?: DeliveryTrackEventDto[];
}

export interface StoreDeliverySettingsDto {
  id: string;
  storeId: string;
  handoffType: "COURIER" | "PVZ";
  senderCityCode: number;
  senderCityName?: string | null;
  senderAddress?: string | null;
  senderPhone: string;
  senderCompany?: string | null;
  senderName?: string | null;
  senderPvzCode?: string | null;
  isEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertStoreDeliverySettingsDto {
  storeId: string;
  handoffType: "COURIER" | "PVZ";
  senderCityCode: number;
  senderCityName?: string;
  senderAddress?: string;
  senderPhone: string;
  senderCompany?: string;
  senderName?: string;
  senderPvzCode?: string;
  isEnabled?: boolean;
}

export interface CdekCityLookupDto {
  code: number;
  name: string;
  /** Регион, чтобы отличать одноимённые города в справочнике СДЭК. */
  region?: string;
  countryCode?: string;
}

export interface CdekPickupPointLookupDto {
  code: string;
  name: string;
  address?: string;
}

// ── Реферальная система ───────────────────────────────────────────────────

export interface ReferralStatsDto {
  invited: number;
  purchased: number;
  earnedTotal: number;
  pendingHold: number;
}

export interface MyReferralsDto {
  code: string;
  botLink: string;
  webLink: string;
  stats: ReferralStatsDto;
}

export interface ReferralPendingDto {
  teaser?: number;
  minOrderForFixed?: number;
  credited?: number;
}

export type ReferralRewardStatus = "pending" | "paid" | "cancelled";

export interface ReferralRewardDto {
  id: string;
  role: "referrer" | "referred";
  orderId: string;
  referrerAmount: number;
  referredAmount: number;
  status: ReferralRewardStatus;
  holdUntil?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface ReferralRewardsPageDto {
  items: ReferralRewardDto[];
  nextCursor: string | null;
  hasMore: boolean;
}
