import { makeAutoObservable } from "mobx";
import type {
  DeliveryQuoteDto,
  DeliveryQuoteOptionDto,
  DeliveryQuoteSelectionDto,
  DeliverySellerQuoteDto,
} from "@shared/api/models";
import { leroyApi } from "@shared/api/leroyApi";
import { fallbackDeliveryPrice, isPickupKind } from "@shared/lib/delivery";
import { cartStore } from "./cartStore";

export interface SelectedPickupPoint {
  code: string;
  name: string;
  address?: string;
  city?: string;
  cityCode?: number;
  type?: "PVZ" | "POSTAMAT";
}

function optionKey(option: DeliveryQuoteOptionDto): string {
  return option.id || `${option.storeId ?? "store"}-${option.tariffCode ?? option.kind}`;
}

class DeliveryStore {
  city = "";
  cityCode: number | null = null;

  quote: DeliveryQuoteDto | null = null;
  loading = false;
  error = "";

  /** One selected option id per seller. */
  selectedByStore: Record<string, string> = {};
  selectedPoint: SelectedPickupPoint | null = null;

  private requestKey = "";
  private inFlight: Promise<void> | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  get sellers(): DeliverySellerQuoteDto[] {
    if (this.quote?.sellers?.length) return this.quote.sellers;
    // Legacy/fallback: synthesize one seller group from flat options.
    if (this.quote?.options?.length) {
      return [
        {
          storeId: "__legacy__",
          storeName: "Доставка",
          senderCityCode: this.cityCode ?? 0,
          senderSource: "default",
          subtotal: this.quote.subtotal ?? cartStore.subtotal,
          weightG: this.quote.weightG ?? 0,
          fallback: Boolean(this.quote.fallback),
          options: this.quote.options,
        },
      ];
    }
    return [];
  }

  get hasPerSellerQuotes(): boolean {
    return Boolean(this.quote?.sellers?.length);
  }

  optionsForSeller(storeId: string): DeliveryQuoteOptionDto[] {
    return this.sellers.find((s) => s.storeId === storeId)?.options ?? [];
  }

  selectedOptionFor(storeId: string): DeliveryQuoteOptionDto | undefined {
    const options = this.optionsForSeller(storeId);
    const selectedId = this.selectedByStore[storeId];
    return options.find((o) => optionKey(o) === selectedId) ?? options[0];
  }

  selectOption(storeId: string, option: DeliveryQuoteOptionDto): void {
    this.selectedByStore[storeId] = optionKey(option);
  }

  /** All sellers have a selected option. */
  get isSelectionComplete(): boolean {
    return this.sellers.length > 0 && this.sellers.every((s) => !!this.selectedOptionFor(s.storeId));
  }

  get missingSellerNames(): string[] {
    return this.sellers
      .filter((s) => !this.selectedOptionFor(s.storeId))
      .map((s) => s.storeName);
  }

  /** Sellers that ship themselves without configured CDEK sender settings. */
  get unconfiguredSellers(): DeliverySellerQuoteDto[] {
    return this.sellers.filter((s) => s.unconfigured);
  }

  get selectedOptions(): DeliveryQuoteOptionDto[] {
    return this.sellers
      .map((s) => this.selectedOptionFor(s.storeId))
      .filter((o): o is DeliveryQuoteOptionDto => Boolean(o));
  }

  get price(): number {
    if (this.selectedOptions.length > 0) {
      return this.selectedOptions.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
    }
    return fallbackDeliveryPrice(cartStore.subtotal);
  }

  get isFallback(): boolean {
    // Цитата ещё не загружена — расчёта не было, «предварительным» он не
    // является: баннер об этом рисовать нельзя (иначе «СДЭК недоступен»
    // мигает при каждом открытии оформления до выбора города).
    if (!this.quote) return false;
    if (this.quote.fallback) return true;
    return this.sellers.some((s) => s.fallback);
  }

  get needsPoint(): boolean {
    return this.selectedOptions.some((o) => isPickupKind(o.kind));
  }

  get selectedTitle(): string {
    const options = this.selectedOptions;
    if (options.length === 0) return "Доставка";
    if (options.length === 1) return options[0].title || "Доставка";
    return `Доставка: ${options.length} отправления`;
  }

  get pointAddress(): string {
    const point = this.selectedPoint;
    if (!point) return "";
    return [point.city, point.address].filter(Boolean).join(", ");
  }

  get expiresAtMs(): number | null {
    if (!this.quote?.expiresAt) return null;
    const ms = Date.parse(this.quote.expiresAt);
    return Number.isNaN(ms) ? null : ms;
  }

  get isExpired(): boolean {
    const ms = this.expiresAtMs;
    return ms !== null && Date.now() > ms;
  }

  /** Selected quotes for POST /orders. */
  get deliveryQuotes(): DeliveryQuoteSelectionDto[] {
    return this.sellers.flatMap((seller) => {
      const option = this.selectedOptionFor(seller.storeId);
      if (!option?.quoteId) return [];
      return [
        {
          storeId: seller.storeId,
          quoteId: option.quoteId,
          tariffCode: option.tariffCode,
          pickupCode: option.pickupPointCode ?? (isPickupKind(option.kind) ? this.selectedPoint?.code : null) ?? null,
        },
      ];
    });
  }

  reset(): void {
    this.city = "";
    this.cityCode = null;
    this.quote = null;
    this.loading = false;
    this.error = "";
    this.selectedByStore = {};
    this.selectedPoint = null;
    this.requestKey = "";
    this.inFlight = null;
  }

  setCity(city: string, cityCode?: number | null): void {
    const nextCity = city.trim();
    const nextCode = cityCode ?? this.cityCode;
    if (nextCity === this.city && nextCode === this.cityCode) return;
    this.city = nextCity;
    this.cityCode = nextCode ?? null;
    // Сохранённые адреса профиля содержат только текст города — кода СДЭК
    // в них нет. Без кода квоты падают с 400 «Укажите код города СДЭК»,
    // поэтому резолвим код по справочнику и только потом считаем доставку.
    if (this.city && this.cityCode == null) {
      void this.resolveCityCode(this.city);
      return;
    }
    void this.loadQuote(true);
  }

  private async resolveCityCode(city: string): Promise<void> {
    let code: number | undefined;
    try {
      code = (await leroyApi.cdekCities(city, 1))?.[0]?.code;
    } catch {
      // Справочник недоступен — ниже будет читаемая ошибка квот.
    }
    if (this.city === city && this.cityCode == null && code) {
      this.cityCode = code;
    }
    void this.loadQuote(true);
  }

  selectPoint(point: SelectedPickupPoint | null): void {
    this.selectedPoint = point;
    if (!point) return;
    if (point.city) {
      const nextCity = point.city.trim();
      const nextCode = point.cityCode ?? this.cityCode;
      const changed = nextCity !== this.city || nextCode !== this.cityCode;
      this.city = nextCity;
      this.cityCode = nextCode ?? null;
      if (changed) void this.loadQuote(true);
    }
  }

  async ensureFreshQuote(): Promise<void> {
    if (this.isExpired) {
      await this.loadQuote(true);
      return;
    }
    await this.loadQuote(false);
  }

  async loadQuote(force = false): Promise<void> {
    if (this.inFlight) await this.inFlight;
    if (cartStore.items.length === 0) {
      this.quote = null;
      this.requestKey = "";
      this.selectedByStore = {};
      return;
    }

    const key = JSON.stringify({
      city: this.city,
      cityCode: this.cityCode,
      subtotal: cartStore.subtotal,
      pickupPointCode: this.selectedPoint?.code ?? null,
      items: cartStore.items.map((i) => ({ id: i.product.id, qty: i.quantity })),
    });
    if (!force && this.quote && key === this.requestKey) return;
    this.requestKey = key;

    const run = this.fetchQuote();
    this.inFlight = run;
    try {
      await run;
    } finally {
      if (this.inFlight === run) this.inFlight = null;
    }
  }

  private syncSelections(quote: DeliveryQuoteDto): void {
    const sellers = quote.sellers?.length
      ? quote.sellers
      : [
          {
            storeId: "__legacy__",
            storeName: "Доставка",
            senderCityCode: this.cityCode ?? 0,
            senderSource: "default" as const,
            subtotal: quote.subtotal ?? cartStore.subtotal,
            weightG: quote.weightG ?? 0,
            fallback: Boolean(quote.fallback),
            options: quote.options ?? [],
          },
        ];
    const next: Record<string, string> = {};
    for (const seller of sellers) {
      const current = this.selectedByStore[seller.storeId];
      const stillExists = seller.options.some((o) => optionKey(o) === current);
      if (stillExists && current) {
        next[seller.storeId] = current;
      } else if (seller.options[0]) {
        next[seller.storeId] = optionKey(seller.options[0]);
      }
    }
    this.selectedByStore = next;
  }

  private async fetchQuote(): Promise<void> {
    this.loading = true;
    this.error = "";
    try {
      const point = this.selectedPoint;
      const quote = await leroyApi.deliveryQuote({
        toCityCode: this.cityCode ?? undefined,
        toCityName: this.city || undefined,
        pickupPointCode: point?.code,
        pickupPointAddress: point ? this.pointAddress : undefined,
      });
      this.quote = quote;
      this.syncSelections(quote);
    } catch (e) {
      if (!this.quote) this.quote = null;
      this.error = e instanceof Error ? e.message : "Не удалось рассчитать доставку";
    } finally {
      this.loading = false;
    }
  }
}

export const deliveryStore = new DeliveryStore();
