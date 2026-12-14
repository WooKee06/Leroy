import { makeAutoObservable, runInAction } from "mobx";
import type {
  ProductDto,
  PayoutMethodDto,
  PayoutMethodType,
  RawSellerOrder,
  Seller,
  SellerAnalyticsDto,
  SellerBalanceDto,
  SellerDashboardDto,
  StoreDto,
} from "@shared/api/models";
import { mapSeller } from "@shared/api/models";
import { leroyApi } from "@shared/api/leroyApi";
import { getAuthToken, imageUrlWithCacheBust } from "@shared/api/client";

class SellerStore {
  seller: Seller | null = null;
  sellerDto: StoreDto | null = null;
  products: ProductDto[] = [];
  dashboard: SellerDashboardDto | null = null;
  balance: SellerBalanceDto | null = null;
  analytics: SellerAnalyticsDto | null = null;
  orders: RawSellerOrder[] = [];
  /** Способы вывода средств (привязанные карты/кошельки). */
  payoutMethods: PayoutMethodDto[] = [];
  /** Режим привязки: live — виджет ЮKassa, mock — номер карты (e2e),
   * unconfigured — шлюз выплат ещё не настроен платформой. */
  payoutMode: "mock" | "live" | "unconfigured" = "unconfigured";
  /** agentId шлюза выплат для инициализации виджета на фронте. */
  payoutGatewayId = "";

  loaded = false;
  loading = false;

  /** False until the seller enabled CDEK sender settings (overview flag). */
  deliveryConfigured = true;

  balanceLoading = false;
  payoutMethodsLoading = false;
  analyticsLoading = false;
  ordersLoading = false;

  private loadPromise: Promise<void> | null = null;
  private balancePromise: Promise<void> | null = null;
  private orderPromise: Promise<void> | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  private get available(): boolean {
    return !!getAuthToken();
  }

  async ensureLoaded(force = false) {
    if (!this.available) return;
    if (this.loaded && !force) return;
    if (this.loading) {
      await this.loadPromise;
      // If a forced refresh was requested while a load was in flight,
      // run one more load so we don't miss just-created/updated data.
      if (!force || this.loading) return;
    }
    if (this.loading) return;

    this.loading = true;
    const promise = this.loadCore();
    this.loadPromise = promise;
    await promise;
  }

  private async loadCore() {
    try {
      const overview = await leroyApi.sellerOverview();

      runInAction(() => {
        this.sellerDto = overview.store;
        this.seller = mapSeller(overview.store);
        this.dashboard = overview.dashboard;
        this.products = overview.products.items;
        // Older servers omit the flag — keep the prompt hidden for them.
        this.deliveryConfigured = overview.deliveryConfigured ?? true;
        this.loaded = true;
      });
    } catch {
      runInAction(() => {
        this.loaded = true;
      });
    } finally {
      runInAction(() => {
        this.loading = false;
        this.loadPromise = null;
      });
    }
  }

  async refresh() {
    // Soft refresh: keep current content visible while reloading.
    await this.ensureLoaded(true);
  }

  updateStore(store: StoreDto) {
    this.sellerDto = store;
    this.seller = mapSeller(store);
  }

  setStore(store: StoreDto) {
    this.sellerDto = store;
    this.seller = mapSeller(store);
    this.dashboard = {
      totalSales: 0,
      totalOrders: 0,
      totalProducts: 0,
      rating: 0,
      totalEarned: 0,
      totalPayouts: 0,
      balance: 0,
      productViews: 0,
      recentOrders: [],
    };
    this.products = [];
    this.loaded = true;
  }

  async refreshProducts() {
    if (!this.sellerDto?.id) return;
    try {
      const page = await leroyApi.storeProducts(this.sellerDto.id);
      runInAction(() => {
        this.products = page.items;
      });
    } catch {
      // ignore
    }
  }

  async loadBalance(force = false) {
    if (this.balance && !force) return;
    if (!this.available) return;
    if (this.balanceLoading) {
      await this.balancePromise;
      return;
    }

    this.balanceLoading = true;
    const promise = this.loadBalanceCore();
    this.balancePromise = promise;
    await promise;
  }

  private async loadBalanceCore() {
    try {
      const data = await leroyApi.sellerBalance();
      runInAction(() => {
        this.balance = data;
      });
    } catch {
      // ignore — как и было, поведение не меняли
    } finally {
      runInAction(() => {
        this.balanceLoading = false;
        this.balancePromise = null;
      });
    }
  }

  // ── Способы вывода средств ────────────────────────────────────────────────

  async loadPayoutMethods(force = false) {
    if (!this.available) return;
    if (this.payoutMethods.length > 0 && !force) return;
    if (this.payoutMethodsLoading) return;
    this.payoutMethodsLoading = true;
    try {
      const config = await leroyApi.getPayoutMethods();
      runInAction(() => {
        this.payoutMethods = config.items;
        this.payoutMode = config.mode;
        this.payoutGatewayId = config.gatewayId;
      });
    } catch {
      // Пустой список — продавец увидит форму привязки.
    } finally {
      runInAction(() => {
        this.payoutMethodsLoading = false;
      });
    }
  }

  async addPayoutMethod(body: {
    type: PayoutMethodType;
    holderName?: string;
    cardNumber?: string;
    /** Синоним карты из виджета ЮKassa (live-режим). */
    externalToken?: string;
    /** Последние 4 цифры вместе с токеном (для маски). */
    maskedLast4?: string;
  }): Promise<PayoutMethodDto> {
    const created = await leroyApi.createPayoutMethod(body);
    runInAction(() => {
      if (created.isDefault) {
        this.payoutMethods = [
          created,
          ...this.payoutMethods.map((m) => ({ ...m, isDefault: false })),
        ];
      } else {
        this.payoutMethods = [created, ...this.payoutMethods];
      }
    });
    return created;
  }

  async removePayoutMethod(id: string): Promise<void> {
    await leroyApi.deletePayoutMethod(id);
    runInAction(() => {
      this.payoutMethods = this.payoutMethods.filter((m) => m.id !== id);
    });
  }

  async makeDefaultPayoutMethod(id: string): Promise<void> {
    await leroyApi.setDefaultPayoutMethod(id, true);
    runInAction(() => {
      this.payoutMethods = this.payoutMethods.map((m) => ({
        ...m,
        isDefault: m.id === id,
      }));
    });
  }

  async loadAnalytics(period: "day" | "week" | "month" = "month") {
    if (this.analytics || this.analyticsLoading) return;
    this.analyticsLoading = true;
    try {
      const data = await leroyApi.sellerAnalytics(period);
      runInAction(() => {
        this.analytics = data;
      });
    } catch {
      // ignore
    } finally {
      runInAction(() => {
        this.analyticsLoading = false;
      });
    }
  }

  async loadOrders(force = false) {
    if (this.orders.length > 0 && !force) return;
    if (!this.available) return;
    if (this.ordersLoading) {
      await this.orderPromise;
      return;
    }
    this.ordersLoading = true;
    const promise = this.loadOrdersCore();
    this.orderPromise = promise;
    await promise;
  }

  private async loadOrdersCore() {
    try {
      const data = await leroyApi.sellerOrders();
      runInAction(() => {
        this.orders = data.map((order) => ({
          ...order,
          items: order.items?.map((item) => ({
            ...item,
            imageUrl: imageUrlWithCacheBust(item.imageUrl, order.createdAt),
          })),
        }));
      });
    } catch {
      // ignore
    } finally {
      runInAction(() => {
        this.ordersLoading = false;
        this.orderPromise = null;
      });
    }
  }

  addProduct(product: ProductDto) {
    this.products.unshift(product);
    if (this.dashboard) {
      this.dashboard.totalProducts = (this.dashboard.totalProducts ?? 0) + 1;
    }
  }

  updateProduct(product: ProductDto) {
    const index = this.products.findIndex((p) => p.id === product.id);
    if (index >= 0) {
      this.products[index] = product;
    } else {
      this.addProduct(product);
    }
  }

  removeProduct(id: string) {
    this.products = this.products.filter((p) => p.id !== id);
    if (this.dashboard) {
      this.dashboard.totalProducts = Math.max(
        0,
        (this.dashboard.totalProducts ?? 0) - 1,
      );
    }
  }

  updateOrder(order: RawSellerOrder) {
    const normalized = {
      ...order,
      items: order.items?.map((item) => ({
        ...item,
        imageUrl: imageUrlWithCacheBust(item.imageUrl, order.createdAt),
      })),
    };
    const index = this.orders.findIndex((o) => o.id === normalized.id);
    if (index >= 0) {
      this.orders[index] = normalized;
    } else {
      this.orders.unshift(normalized);
    }
  }
}

export const sellerStore = new SellerStore();
