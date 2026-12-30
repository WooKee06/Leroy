import { makeAutoObservable } from "mobx";
import type { Product } from "@shared/api/models";
import { leroyApi } from "@shared/api/leroyApi";
import { accountStore } from "@shared/stores/accountStore";
import { cartStore } from "@shared/stores/cartStore";

class ProductBarStore {
  product: Product | null = null;
  qty = 1;
  selectedSize: string | undefined = undefined;
  selectedColor: string | undefined = undefined;
  /** Подписан ли покупатель на уведомление о поступлении этого товара. */
  restockSubscribed = false;
  restockLoading = false;

  constructor() {
    makeAutoObservable(this);
  }

  set(
    product: Product,
    qty: number,
    selectedSize: string | undefined,
    selectedColor: string | undefined,
  ) {
    this.product = product;
    this.qty = qty;
    this.selectedSize = selectedSize;
    this.selectedColor = selectedColor;
  }

  /** Товара нет в наличии (и это не изготовление на заказ). */
  get outOfStock(): boolean {
    const p = this.product;
    return !!p && !p.isMadeToOrder && (p.stock ?? 0) === 0;
  }

  setRestockSubscribed(subscribed: boolean) {
    this.restockSubscribed = subscribed;
  }

  /**
   * Подписка на уведомление о поступлении. Неавторизованным показываем
   * логин-промпт: анонимную подписку backend не примет.
   */
  async subscribeRestock() {
    const product = this.product;
    if (!product || this.restockSubscribed || this.restockLoading) return;
    if (!accountStore.isAuthenticated) {
      accountStore.openLoginPrompt();
      return;
    }
    this.restockLoading = true;
    try {
      await leroyApi.subscribeRestock(product.id);
      this.restockSubscribed = true;
    } finally {
      this.restockLoading = false;
    }
  }

  inc() {
    this.qty = Math.min(99, this.qty + 1);
  }

  dec() {
    this.qty = Math.max(1, this.qty - 1);
  }

  get inCart(): boolean {
    if (!this.product) return false;
    return cartStore.items.some(
      (i) =>
        i.product.id === this.product!.id &&
        i.selectedSize === this.selectedSize &&
        i.selectedColor === this.selectedColor,
    );
  }

  get totalLabel(): string {
    if (!this.product) return "";
    return (this.qty * this.product.price).toLocaleString("ru-RU");
  }

  async toggleCart() {
    if (!this.product) return;
    if (this.inCart) {
      await cartStore.removeItem(
        this.product.id,
        this.selectedSize,
        this.selectedColor,
      );
    } else {
      await cartStore.addItem(
        this.product,
        this.selectedSize,
        this.selectedColor,
        this.qty,
      );
    }
  }
}

export const productBarStore = new ProductBarStore();