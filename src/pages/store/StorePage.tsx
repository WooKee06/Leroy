import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { observer } from "mobx-react-lite";
import { FiActivity, FiBarChart2, FiGrid } from "react-icons/fi";
import type { Product, Seller } from "@shared/api/models";
import { mapProduct, mapSeller } from "@shared/api/models";
import { leroyApi } from "@shared/api/leroyApi";
import { favoritesStore } from "@shared/stores/favoritesStore";
import { catalogStore } from "@shared/stores/catalogStore";
import PageContainer from "@shared/ui/PageContainer";
import { StorePageSkeleton } from "@shared/ui/Skeletons";
import Tabs from "@shared/ui/Tabs/Tabs";
import type { TabItem } from "@shared/ui/Tabs/Tabs";
import ProductFiltersSheet from "@shared/ui/ProductFiltersSheet";
import {
  DEFAULT_PRODUCT_FILTERS,
  applyProductFilters,
  buildFilterChips,
  hasActiveFilters,
  pluralizeProducts,
  removeFilterChip,
  type ProductFilters,
} from "@shared/lib/productFilters";
import ProductCard from "@widgets/product/ProductCard";
import StoreStatusBadge from "@shared/ui/store/StoreStatusBadge";
import styles from "./StorePage.module.scss";
import { useInfiniteScroll } from "@/shared/lib/hooks/useInfiniteScroll";
import StoreToolbar from "./StoreToolbar";

type Tab = "items" | "analytics" | "activity";

const STORE_TABS: TabItem<Tab>[] = [
  { id: "items", label: "Товары", icon: <FiGrid size={16} /> },
  { id: "analytics", label: "Аналитика", icon: <FiBarChart2 size={16} /> },
  { id: "activity", label: "Активность", icon: <FiActivity size={16} /> },
];

const wide = (url: string) =>
  url.replace(/w=\d+&h=\d+&fit=crop/, "w=1200&h=700&fit=crop");

const avatarFit = (url: string) =>
  url.replace(/w=\d+&h=\d+&fit=crop/, "w=200&h=200&fit=crop");

const formatCompact = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);

const PAGE_SIZE = 20;

function appendUniqueProducts(current: Product[], additions: Product[]): Product[] {
  const ids = new Set(current.map((product) => product.id));
  const next = additions.filter((product) => {
    if (ids.has(product.id)) return false;
    ids.add(product.id);
    return true;
  });
  return next.length > 0 ? [...current, ...next] : current;
}

function StorePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("items");
  const [seller, setSeller] = useState<Seller | undefined>(undefined);
  const [notFound, setNotFound] = useState(false);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  // Поиск и фильтры живут локально на странице магазина: у каждого
  // магазина свой набор, при переходе к другому — сбрасывается.
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<ProductFilters>(
    DEFAULT_PRODUCT_FILTERS,
  );
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Полный ассортимент магазина, дочитанный в фоне. Нужен, чтобы поиск
  // и фильтры работали по всему каталогу магазина, а не только по
  // загруженным страницам бесконечного скролла.
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const pageCacheRef = useRef(new Map<number, Product[]>());
  const pageRequestsRef = useRef(new Map<number, Promise<Product[]>>());
  const generationRef = useRef(0);

  const fetchPage = useCallback((pageNumber: number, store: Seller) => {
    const cached = pageCacheRef.current.get(pageNumber);
    if (cached) return Promise.resolve(cached);

    const requests = pageRequestsRef.current;
    const existing = requests.get(pageNumber);
    if (existing) return existing;

    const cache = pageCacheRef.current;
    const request = leroyApi
      .storeProducts(id!, pageNumber, PAGE_SIZE)
      .then((res) => {
        const items = res.items.map((product) => mapProduct(product, store));
        cache.set(pageNumber, items);
        return items;
      });
    requests.set(pageNumber, request);
    return request;
  }, [id]);

  const loadMore = useCallback(async () => {
    if (!id || !seller || loadingMore || page >= totalPages) return;

    const generation = generationRef.current;
    const next = page + 1;
    setLoadingMore(true);
    try {
      const items = await fetchPage(next, seller);
      if (generation !== generationRef.current) return;
      setAllProducts((current) => appendUniqueProducts(current, items));
      setPage(next);
    } catch (error) {
    } finally {
      if (generation === generationRef.current) setLoadingMore(false);
    }
  }, [id, seller, loadingMore, page, totalPages, fetchPage]);

  const isFiltering = query.trim().length > 0 || hasActiveFilters(filters);

  const sentinelRef = useInfiniteScroll(
    loadMore,
    page < totalPages && !isFiltering,
  );

  useEffect(() => {
    if (!id) {
      setNotFound(true);
      return;
    }
    let alive = true;
    generationRef.current += 1;
    pageCacheRef.current = new Map();
    pageRequestsRef.current = new Map();
    setSeller(undefined);
    setPage(1);
    setTotalPages(1);
    setLoadingMore(false);
    setNotFound(false);
    setQuery("");
    setFilters(DEFAULT_PRODUCT_FILTERS);
    setFiltersOpen(false);
    setAllProducts([]);

    Promise.all([
      leroyApi.store(id).then(mapSeller),
      leroyApi.storeProducts(id, 1, PAGE_SIZE),
    ])
      .then(async ([store, products]) => {
        if (!alive) return;
        const firstPage = products.items.map((p) => mapProduct(p, store));
        pageCacheRef.current.set(1, firstPage);
        setSeller(store);
        setTotalPages(products.totalPages);
        setAllProducts(firstPage);
        void catalogStore.load();

        // Дочитка и infinite scroll используют один кэш страниц: одна страница
        // магазина не может быть скачана и смонтирована дважды.
        const rest: Product[] = [];
        for (let p = 2; p <= products.totalPages; p++) {
          try {
            const items = await fetchPage(p, store);
            if (!alive) return;
            rest.push(...items);
          } catch {
            break;
          }
        }
        if (alive && rest.length > 0) {
          setAllProducts((current) => appendUniqueProducts(current, rest));
        }
      })
      .catch(() => {
        if (alive) setNotFound(true);
      });

    return () => {
      alive = false;
      generationRef.current += 1;
    };
  }, [id, fetchPage]);

  /** Результат: обычный режим — лента пагинации, при поиске/фильтрах — отбор по магазину. */
  const visibleProducts = useMemo(() => {
    if (!isFiltering) return allProducts.slice(0, page * PAGE_SIZE);
    const q = query.trim().toLowerCase();
    const searched = q
      ? allProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.description ?? "").toLowerCase().includes(q),
        )
      : allProducts;
    return applyProductFilters(searched, filters);
  }, [isFiltering, query, filters, page, allProducts]);

  // Категории, реально представленные в этом магазине — их и показываем в шторке.
  const storeCategories = useMemo(() => {
    const present = new Set(allProducts.map((p) => p.category));
    return catalogStore.categories.filter(
      (c) => c.id !== "all" && present.has(c.id),
    );
  }, [allProducts, catalogStore.categories]);

  const categories = catalogStore.categories;
  const chips = useMemo(
    () => buildFilterChips(filters, catalogStore.categoryName),
    [filters, categories],
  );

  const resetFilters = () => {
    setFilters(DEFAULT_PRODUCT_FILTERS);
    setQuery("");
  };

  const getResultCount = (nextFilters: ProductFilters) => {
    const q = query.trim().toLowerCase();
    const searched = q
      ? allProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.description ?? "").toLowerCase().includes(q),
        )
      : allProducts;
    return applyProductFilters(searched, nextFilters).length;
  };

  if (notFound) {
    return (
      <div
        className="page-wrapper"
        style={{ padding: 40, textAlign: "center" }}
      >
        <p>Магазин не найден</p>
        <button onClick={() => navigate(-1)}>Назад</button>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className={styles.page}>
        <StorePageSkeleton />
      </div>
    );
  }

  const totalReviews = allProducts.reduce(
    (sum, p) => sum + p.reviewCount,
    0,
  );

  const stats = [
    { value: formatCompact(seller.orderCount), label: "Заказов" },
    { value: seller.productCount, label: "Товаров" },
    { value: seller.rating.toFixed(1), label: "Рейтинг" },
    { value: totalReviews, label: "Отзывов" },
    { value: favoritesStore.countForStore(seller.id), label: "В избранном" },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.cover}>
        <img
          className={styles.coverImage}
          src={wide(seller.cover ?? "")}
          alt=""
        />
      </div>

      <PageContainer>
        <div className={styles.header}>
          <img
            className={styles.avatar}
            src={avatarFit(seller.avatar)}
            alt={seller.name}
          />

          <div className={styles.identity}>
            <div className={styles.nameRow}>
              <h1 className={styles.name}>{seller.name}</h1>
              <StoreStatusBadge seller={seller} />
            </div>
            <p className={styles.desc}>{seller.description}</p>
          </div>
        </div>

        <div className={styles.stats}>
          {stats.map((s) => (
            <div className={styles.stat} key={s.label}>
              <div className={styles.statValue}>{s.value}</div>
              <div className={styles.statLabel}>{s.label}</div>
            </div>
          ))}
        </div>

        <Tabs tabs={STORE_TABS} activeTab={tab} onChange={setTab} />

        <div className={styles.content}>
          <div key={tab} className={styles.tabContent}>
            {tab === "analytics" ? (
              <div className={styles.analytics}>
                <div className={styles.analyticsRow}>
                  <span className={styles.analyticsValue}>
                    {formatCompact(seller.orderCount)}
                  </span>
                  <span className={styles.analyticsLabel}>
                    Заказов всего
                  </span>
                </div>
                <div className={styles.analyticsRow}>
                  <span className={styles.analyticsValue}>
                    {seller.productCount}
                  </span>
                  <span className={styles.analyticsLabel}>
                    Товаров в каталоге
                  </span>
                </div>
                <div className={styles.analyticsRow}>
                  <span className={styles.analyticsValue}>
                    {seller.rating.toFixed(1)}
                  </span>
                  <span className={styles.analyticsLabel}>
                    Средний рейтинг
                  </span>
                </div>
              </div>
            ) : tab === "activity" ? (
              <div className={styles.activity}>
                <span className={styles.activityText}>
                  Активность появится после первых взаимодействий
                </span>
              </div>
            ) : (
              <>
                <StoreToolbar
                  query={query}
                  onQueryChange={setQuery}
                  activeFilters={chips.length}
                  onOpenFilters={() => setFiltersOpen(true)}
                  chips={chips}
                  onRemoveChip={(chip) =>
                    setFilters((f) => removeFilterChip(f, chip))
                  }
                  onResetFilters={resetFilters}
                />

                {isFiltering && visibleProducts.length > 0 && (
                  <p className={styles.resultCount}>
                    Найдено {visibleProducts.length}{" "}
                    {pluralizeProducts(visibleProducts.length)}
                  </p>
                )}

                <div className={styles.grid}>
                  {visibleProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      variant="medium"
                    />
                  ))}
                  {isFiltering && visibleProducts.length === 0 && (
                    <div className={styles.empty}>
                      <span className={styles.emptyTitle}>
                        Ничего не найдено
                      </span>
                      <span className={styles.emptyText}>
                        Попробуйте изменить запрос или сбросить фильтры
                      </span>
                      <button
                        type="button"
                        className={styles.emptyBtn}
                        onClick={resetFilters}
                      >
                        Сбросить
                      </button>
                    </div>
                  )}
                  {!isFiltering && loadingMore && (
                    <div className={styles.spinner}>Загрузка…</div>
                  )}
                  {!isFiltering && <div ref={sentinelRef} />}
                </div>
              </>
            )}
          </div>
        </div>
      </PageContainer>

      <ProductFiltersSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        products={allProducts}
        categories={storeCategories}
        filters={filters}
        onChange={setFilters}
        getResultCount={getResultCount}
      />
    </div>
  );
}

export default observer(StorePage);
