import { makeAutoObservable, runInAction } from 'mobx';
import type { Order } from '@shared/api/models';
import { leroyApi } from '@shared/api/leroyApi';
import { getAuthToken } from '@shared/api/client';

/** Группы статусов заказа — единый источник для плиток и графиков. */
export const AWAITING_STATUSES = ['pending', 'paid', 'accepted'];
export const SHIPPING_STATUSES = ['preparing', 'ready_for_delivery', 'shipped'];
export const RECEIVED_STATUSES = ['delivered', 'completed'];

class OrdersStore {
  orders: Order[] = [];
  loaded = false;
  loading = false;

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
      await this.loadingPromise;
      return;
    }

    this.loading = true;
    const promise = leroyApi
      .myOrders()
      .then((items) => {
        runInAction(() => {
          this.orders = items;
          this.loaded = true;
        });
      })
      .catch(() => {
        // keep existing orders if we already have them
      })
      .finally(() => {
        runInAction(() => {
          this.loading = false;
          this.loadingPromise = null;
        });
      });

    this.loadingPromise = promise;
    await promise;
  }

  private loadingPromise: Promise<void> | null = null;

  async refresh() {
    await this.ensureLoaded(true);
  }

  updateOrder(order: Order) {
    const index = this.orders.findIndex((o) => o.id === order.id);
    if (index >= 0) {
      this.orders[index] = order;
    } else {
      this.orders.unshift(order);
    }
  }

  get awaitingCount(): number {
    return this.orders.filter((o) => AWAITING_STATUSES.includes(o.status))
      .length;
  }

  get shippingCount(): number {
    return this.orders.filter((o) => SHIPPING_STATUSES.includes(o.status))
      .length;
  }

  get receivedCount(): number {
    return this.orders.filter((o) => RECEIVED_STATUSES.includes(o.status))
      .length;
  }
}

export const ordersStore = new OrdersStore();
