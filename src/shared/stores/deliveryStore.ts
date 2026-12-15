import { makeAutoObservable, runInAction } from "mobx";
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
  private quoteKey = "";
  private inFlightKey = "";
  private inFlight: Promise<void> | null = null;
  private generation = 0;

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
    this.generation += 1;
    this.city = "";
    this.cityCode = null;
    this.quote = null;
    this.loading = false;
    this.error = "";
    this.selectedByStore = {};
    this.selectedPoint = null;
    this.requestKey = "";
    this.quoteKey = "";
    this.inFlightKey = "";
    this.inFlight = null;
  }

  async setCity(city: string, cityCode?: number | null): Promise<void> {
    const nextCity = city.trim();
    const nextCode = cityCode ?? this.cityCode;
    const changed = nextCity !== this.city || nextCode !== this.cityCode;
    if (changed) {
      this.generation += 1;
      this.city = nextCity;
      this.cityCode = nextCode ?? null;
    }
    // Сохранённые адреса профиля содержат только текст города — кода СДЭК
    // в них нет. Сначала разрешаем код, затем запускаем один расчёт квоты.
    if (this.city && this.cityCode == null) {
      await this.resolveCityCode(this.city);
    }
    await this.loadQuote(changed);
  }

  private async resolveCityCode(city: string): Promise<void> {
    let code: number | undefined;
    try {
      code = (await leroyApi.cdekCities(city, 1))?.[0]?.code;
    } catch {
      // Справочник недоступен — ниже будет читаемая ошибка квот.
    }
    if (this.city === city && this.cityCode == null && code) {
      runInAction(() => {
        this.cityCode = code;
      });
    }
  }

  selectPoint(point: SelectedPickupPoint | null): void {
    this.selectedPoint = point;
    if (!point) return;
    if (point.city) {
      const nextCity = point.city.trim();
      const nextCode = point.cityCode ?? this.cityCode;
      const changed = nextCity !== this.city || nextCode !== this.cityCode;
      if (changed) {
        this.generation += 1;
        this.city = nextCity;
        this.cityCode = nextCode ?? null;
        void this.loadQuote(true);
      }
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
    if (cartStore.items.length === 0) {
      this.generation += 1;
      this.quote = null;
      this.quoteKey = "";
      this.requestKey = "";
      this.selectedByStore = {};
      this.loading = false;
      return;
    }

    const key = JSON.stringify({
      city: this.city,
      cityCode: this.cityCode,
      subtotal: cartStore.subtotal,
      pickupPointCode: this.selectedPoint?.code ?? null,
      items: cartStore.items.map((i) => ({ id: i.product.id, qty: i.quantity })),
    });
    if (!force && this.quote && key === this.quoteKey) return;
    this.requestKey = key;

    if (this.inFlight) {
      if (this.inFlightKey === key) {
        await this.inFlight;
        return;
      }
      const previousKey = this.inFlightKey;
      await this.inFlight;
      // reset() во время запроса закрывает старую checkout-сессию.
      if (this.requestKey === "" && previousKey !== "") return;
      return this.loadQuote(force);
    }

    const generation = this.generation;
    const run = this.fetchQuote(key, generation);
    this.inFlight = run;
    this.inFlightKey = key;
    try {
      await run;
    } finally {
      if (this.inFlight === run) {
        this.inFlight = null;
        this.inFlightKey = "";
      }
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

  private async fetchQuote(key: string, generation: number): Promise<void> {
    this.loading = true;
    this.error = "";
    const point = this.selectedPoint;
    const city = this.city;
    const cityCode = this.cityCode;
    const pointAddress = point ? this.pointAddress : undefined;
    try {
      const quote = await leroyApi.deliveryQuote({
        toCityCode: cityCode ?? undefined,
        toCityName: city || undefined,
        pickupPointCode: point?.code,
        pickupPointAddress: pointAddress,
      });
      if (generation !== this.generation || key !== this.requestKey) return;
      runInAction(() => {
        this.quote = quote;
        this.quoteKey = key;
        this.syncSelections(quote);
      });
    } catch (e) {
      if (generation !== this.generation || key !== this.requestKey) return;
      runInAction(() => {
        if (!this.quote) this.quote = null;
        this.error = e instanceof Error ? e.message : "Не удалось рассчитать доставку";
      });
    } finally {
      if (generation === this.generation && key === this.requestKey) {
        runInAction(() => {
          this.loading = false;
        });
      }
    }
  }
}

export const deliveryStore = new DeliveryStore();
