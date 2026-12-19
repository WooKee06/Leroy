import { makeAutoObservable, runInAction } from 'mobx';
import type { Category, Product, Seller } from '@shared/api/models';
import { mapProduct, mapSeller } from '@shared/api/models';
import { leroyApi } from '@shared/api/leroyApi';

class CatalogStore {
  products: Product[] = [];
  categories: Category[] = [];
  stores: Seller[] = [];
  loaded = false;
  loading = false;
  /** Set when the last load failed. Prevents auto-retry loops on mount. */
  error: string | null = null;
  /** Пагинация каталога для бесконечной подгрузки. */
  productsPage = 1;
  productsTotalPages = 1;
  productsLoadingMore = false;

  constructor() {
    makeAutoObservable(this);
  }

  async load(force = false) {
    if (this.loaded && !force) return;
    if (this.loading) return;
    // Don't auto-retry after a failure; manual retry passes force=true.
    if (this.error && !force) return;
    this.loading = true;
    this.error = null;
    try {
      const [productPage, categoryList, storePage] = await Promise.all([
        leroyApi.products({ sort: 'popular', limit: 20 }),
        leroyApi.categories(),
        leroyApi.stores(20),
      ]);
      runInAction(() => {
        this.products = productPage.items
          .map((p) => mapProduct(p))
          .filter((p) => Boolean(p.id));
        this.productsPage = productPage.page;
        this.productsTotalPages = productPage.totalPages;
        this.categories = categoryList.map((c) => ({
          id: c.slug || c.id,
          name: c.name,
          icon: c.icon ?? '',
          baseAttributes: c.baseAttributes ?? [],
        })).filter((c) => c.id !== 'all');
        this.categories.unshift({ id: 'all', name: 'Все', icon: 'discover' });
        this.stores = storePage.items
          .map((s) => mapSeller(s))
          .filter((s) => Boolean(s.id));
        this.loaded = true;
        this.error = null;
      });
    } catch {
      runInAction(() => {
        // Keep loaded=false so the UI can show an explicit retry action.
        this.error = 'Не удалось загрузить каталог';
      });
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }

  categoryName(id: string): string {
    return this.categories.find((c) => c.id === id)?.name ?? id;
  }

  storeCategory(storeId: string): string | undefined {
    return this.products.find((p) => p.seller.id === storeId)?.category;
  }

  get featuredProducts(): Product[] {
    return this.products.length > 0
      ? this.products.filter((p) => p.isFeatured)
      : [];
  }

  get hasMoreProducts(): boolean {
    return this.productsPage < this.productsTotalPages;
  }

  /** Подгружает следующую страницу каталога (бесконечный скролл). */
  async loadMoreProducts(): Promise<void> {
    if (this.loading || this.productsLoadingMore) return;
    if (!this.hasMoreProducts) return;
    this.productsLoadingMore = true;
    try {
      const next = await leroyApi.products({
        sort: 'popular',
        limit: 20,
        page: this.productsPage + 1,
      });
      runInAction(() => {
        const mapped = next.items
          .map((p) => mapProduct(p))
          .filter((p) => Boolean(p.id));
        const known = new Set(this.products.map((p) => p.id));
        this.products = [...this.products, ...mapped.filter((p) => !known.has(p.id))];
        this.productsPage = next.page;
        this.productsTotalPages = next.totalPages;
      });
    } catch {
      // Тихо: пользователь просто может проскроллить ещё раз.
    } finally {
      runInAction(() => {
        this.productsLoadingMore = false;
      });
    }
  }
}

export const catalogStore = new CatalogStore();