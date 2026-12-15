import { makeAutoObservable } from "mobx";
import { leroyApi } from "@shared/api/leroyApi";
import { cartStore } from "@shared/stores/cartStore";
import { accountStore } from "@shared/stores/accountStore";
import { deliveryStore } from "@shared/stores/deliveryStore";
import { ordersStore } from "@shared/stores/ordersStore";
import type { Order } from "@shared/api/models";

import { trackCheckoutStarted, trackPurchase } from "@shared/lib/analytics";
import { addressStore } from "./addressStore";
import { formatAddress } from "@shared/lib/address";

/** Secure-context UUID with a fallback for older WebViews. */
function createIdempotencyKey(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export type Step = "closed" | "form" | "processing" | "success";

class CheckoutStore {
  open = false;
  step: Step = "closed";
  selectedAddressId: string | null = null;
  paymentMethod = "balance";
  order: Order | null = null;
  error = "";
  /** One key per checkout attempt; retries reuse the same order. */
  idempotencyKey = "";
  private session = 0;

  constructor() {
    makeAutoObservable(this);
  }

  get selectedAddress() {
    return (
      addressStore.addresses.find((a) => a.id === this.selectedAddressId) ??
      addressStore.defaultAddress
    );
  }

  get addressText(): string {
    return this.selectedAddress
      ? formatAddress(this.selectedAddress)
      : addressStore.defaultAddressText;
  }

  selectAddress(id: string) {
    this.selectedAddressId = id;
  }

  show() {
    if (!accountStore.isAuthenticated) {
      accountStore.openLoginPrompt();
      return;
    }
    this.reset();
    this.open = true;
    this.step = "form";
    this.error = "";
    this.idempotencyKey = createIdempotencyKey();
    void accountStore.loadWallet();
    void this.prepareDelivery(this.session);
    trackCheckoutStarted();
  }

  private async prepareDelivery(session: number): Promise<void> {
    await Promise.allSettled([addressStore.load(), cartStore.load()]);
    if (!this.open || session !== this.session) return;

    const city =
      deliveryStore.city ||
      this.selectedAddress?.city ||
      addressStore.defaultAddress?.city ||
      "";
    if (city) {
      await deliveryStore.setCity(city);
    } else {
      await deliveryStore.loadQuote();
    }
  }

  close() {
    this.session += 1;
    this.open = false;
    this.error = "";
  }

  private reset() {
    this.session += 1;
    this.step = "closed";
    this.order = null;
    this.error = "";
    this.paymentMethod = "balance";
    this.selectedAddressId = null;
    this.idempotencyKey = "";
    deliveryStore.reset();
  }

  /** Goods + delivery, or the server total once the order exists. */
  get total(): number {
    if (this.order) return this.order.total;
    return cartStore.subtotal + deliveryStore.price;
  }

  get deliveryPrice(): number {
    if (this.order) return this.order.deliveryPrice ?? 0;
    return deliveryStore.price;
  }

  async submit() {
    const point = deliveryStore.selectedPoint;
    const needsPoint = deliveryStore.needsPoint;

    if (needsPoint && !point) {
      this.error = "Выберите пункт выдачи или постамат";
      this.step = "form";
      return;
    }

    const address =
      needsPoint && point ? deliveryStore.pointAddress : this.addressText;
    if (!address) {
      this.error = "Выберите адрес доставки в профиле";
      this.step = "form";
      return;
    }

    this.step = "processing";
    this.error = "";
    try {
      if (!this.order) {
        await deliveryStore.ensureFreshQuote();
      }

      // Check before the generic "select delivery" message: an unconfigured
      // seller has no options at all, so the generic message would mislead.
      const unconfigured = deliveryStore.unconfiguredSellers;
      if (unconfigured.length > 0) {
        const names = unconfigured.map((s) => s.storeName).join(", ");
        this.error = `Продавец ещё не настроил доставку: ${names}. Удалите его товары из корзины, чтобы оформить заказ.`;
        this.step = "form";
        return;
      }

      if (!deliveryStore.isSelectionComplete) {
        const missing = deliveryStore.missingSellerNames;
        this.error = missing.length
          ? `Выберите доставку для продавца: ${missing.join(", ")}`
          : "Выберите доставку для каждого продавца";
        this.step = "form";
        return;
      }

      const deliveryQuotes = deliveryStore.deliveryQuotes;
      if (deliveryQuotes.length === 0) {
        throw new Error("Не удалось рассчитать стоимость доставки");
      }

      const deliveryPrice = deliveryStore.price;
      const expectedTotal = cartStore.subtotal + deliveryPrice;

      if (!this.order) {
        await accountStore.loadWallet();
        if (accountStore.balance < expectedTotal) {
          this.error = `Недостаточно средств на балансе. Не хватает ${(
            expectedTotal - accountStore.balance
          ).toLocaleString("ru-RU")} ₽. Пополните баланс через ЮKassa.`;
          this.step = "form";
          return;
        }
      }

      let order = this.order;
      if (!order) {
        const selectedOptions = deliveryStore.selectedOptions;
        const single = selectedOptions.length === 1 ? selectedOptions[0] : undefined;
        order = await leroyApi.createOrder(
          {
            deliveryAddress: address,
            deliveryMethod:
              single?.title ??
              deliveryStore.selectedTitle ??
              "СДЭК",
            paymentMethod: "balance",
            deliveryProvider: "cdek",
            deliveryTariff: single
              ? String(single.tariffCode ?? single.id)
              : undefined,
            deliveryPrice,
            deliveryCityCode: deliveryStore.cityCode ?? undefined,
            deliveryQuoteId:
              deliveryQuotes.length === 1 ? deliveryQuotes[0].quoteId : undefined,
            deliveryQuotes,
            pickupCode: needsPoint ? point?.code : undefined,
            pickupAddress: needsPoint ? deliveryStore.pointAddress : undefined,
          },
          this.idempotencyKey,
        );
        this.order = order;
        await cartStore.clear();
      }

      const payment = await leroyApi.pay(order, "balance");
      if (payment.status !== "completed") {
        throw new Error("Платёж не подтверждён. Попробуйте ещё раз.");
      }
      this.finishPaidOrder(order);
    } catch (e) {
      this.step = "form";
      this.error = e instanceof Error ? e.message : "Не удалось оформить заказ";
      void deliveryStore.loadQuote(true);
    }
  }

  private finishPaidOrder(order: Order): void {
    void accountStore.loadWallet(true);
    this.step = "success";
    trackPurchase(order.id, order.total);
    void ordersStore.refresh();
  }
}

export const checkoutStore = new CheckoutStore();
