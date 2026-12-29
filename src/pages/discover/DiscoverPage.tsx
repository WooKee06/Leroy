import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, m } from "framer-motion";
import { observer } from "mobx-react-lite";
import { FiClock, FiSearch, FiSliders, FiX } from "react-icons/fi";
import { catalogStore } from "@shared/stores/catalogStore";
import { leroyApi } from "@shared/api/leroyApi";
import {
  mapProduct,
  type PopularCategoryDto,
  type Product,
} from "@shared/api/models";
import PageContainer from "@shared/ui/PageContainer";
import { useInfiniteScroll } from "@/shared/lib/hooks/useInfiniteScroll";

import SearchBar from "@shared/ui/SearchBar";
import Skeleton from "@shared/ui/Skeleton";
import {
  ChipRowSkeleton,
  ProductGridSkeleton,
  PromoSliderSkeleton,
} from "@shared/ui/Skeletons";
import ProductFilterChips from "@shared/ui/ProductFilterChips";
import ProductFiltersSheet from "@shared/ui/ProductFiltersSheet";
import {
  DEFAULT_PRODUCT_FILTERS,
  applyProductFilters,
  buildFilterChips,
  hasActiveFilters,
  removeFilterChip,
  type ProductFilters,
} from "@shared/lib/productFilters";
import CategoriesScroll from "@widgets/home/CategoriesScroll/CategoriesScroll";
import PromoSlider from "@widgets/home/PromoSlider/PromoSlider";

import FeaturedProducts from "@widgets/home/FeaturedProducts/FeaturedProducts";
import styles from "./DiscoverPage.module.scss";

const RECENT_SEARCHES_KEY = "leroy:recentSearches";
const RECENT_LIMIT = 6;

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed
          .filter((v): v is string => typeof v === "string")
          .slice(0, RECENT_LIMIT)
      : [];
  } catch {
    return [];
  }
}

function persistRecentSearches(items: string[]): void {
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items));
  } catch {
    // Storage unavailable (private mode) — hints are non-critical.
  }
}

function upsertRecentSearch(items: string[], query: string): string[] {
  const value = query.trim();
  if (value.length < 2) return items;
  const next = [value, ...items.filter((v) => v !== value)];
  return next.slice(0, RECENT_LIMIT);
}

function pluralizeProducts(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "товар";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20))
    return "товара";
  return "товаров";
}

const DiscoverPage = observer(function DiscoverPage() {
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_PRODUCT_FILTERS);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);

  // ── Search hints overlay ─────────────────────────────────────────────
  const arrivedFromSearch = Boolean(
    (location.state as { fromSearch?: boolean } | null)?.fromSearch,
  );
  const [hintsOpen, setHintsOpen] = useState(arrivedFromSearch);
  const [recent, setRecent] = useState<string[]>(loadRecentSearches);
  const [trending, setTrending] = useState<string[]>([]);
  const [popularCategories, setPopularCategories] = useState<
    PopularCategoryDto[]
  >([]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [trendingRes, categoriesRes] = await Promise.allSettled([
        leroyApi.searchTrending(),
        leroyApi.searchPopularCategories(),
      ]);
      if (!alive) return;
      if (trendingRes.status === "fulfilled") {
        setTrending(trendingRes.value.slice(0, 6));
      }
      if (categoriesRes.status === "fulfilled") {
        setPopularCategories(categoriesRes.value.slice(0, 5));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (query.trim()) setHintsOpen(false);
  }, [query]);

  useEffect(() => {
    if (!hintsOpen) return;
    const body = document.body;
    const scrollY = window.scrollY;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    return () => {
      Object.assign(body.style, prev);
      window.scrollTo(0, scrollY);
    };
  }, [hintsOpen]);

  const closeHints = useCallback(
    (options?: { blur?: boolean }) => {
      setHintsOpen(false);
      if (query.trim()) {
        setRecent((items) => {
          const next = upsertRecentSearch(items, query);
          persistRecentSearches(next);
          return next;
        });
      }
      if (options?.blur !== false) inputRef.current?.blur();
    },
    [query],
  );

  const handleSearchFocus = useCallback(() => {
    if (!query.trim()) setHintsOpen(true);
  }, [query]);

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        closeHints();
      }
      if (e.key === "Enter" && query.trim()) {
        setRecent((items) => {
          const next = upsertRecentSearch(items, query);
          persistRecentSearches(next);
          return next;
        });
        inputRef.current?.blur();
      }
    },
    [closeHints, query],
  );

  const pickSuggestion = useCallback((value: string) => {
    setQuery(value);
    setRecent((items) => {
      const next = upsertRecentSearch(items, value);
      persistRecentSearches(next);
      return next;
    });
    setHintsOpen(false);
    inputRef.current?.blur();
  }, []);

  const pickCategory = useCallback(
    (id: string) => {
      setActive(id);
      setFilters((f) =>
        f.categories.length > 0 ? { ...f, categories: [] } : f,
      );
      closeHints();
    },
    [closeHints],
  );

  const removeRecent = useCallback((value: string) => {
    setRecent((items) => {
      const next = items.filter((v) => v !== value);
      persistRecentSearches(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void catalogStore.load(), 200);
    return () => clearTimeout(t);
  }, []);

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;

    let alive = true;
    const handle = setTimeout(async () => {
      try {
        const res = await leroyApi.search(q);
        if (alive) setResults(res.products.map((p) => mapProduct(p)));
      } catch {
        if (alive) setResults([]);
      } finally {
        if (alive) setSearching(false);
      }
    }, 300);

    return () => {
      alive = false;
      clearTimeout(handle);
    };
  }, [query]);

  const isSearching = query.trim() !== "";
  const source = isSearching ? results : catalogStore.products;

  // Бесконечная подгрузка каталога: работает в обычном режиме и с
  // фильтрами/категорией (догруженные товары проходят локальный отбор),
  // но не в режиме серверного поиска — там своя выдача.
  const loadMoreProducts = useCallback(() => {
    if (isSearching) return;
    void catalogStore.loadMoreProducts();
  }, [isSearching]);
  const sentinelRef = useInfiniteScroll(
    loadMoreProducts,
    !isSearching && catalogStore.hasMoreProducts,
  );

  const filtered = useMemo(
    () => applyProductFilters(source, filters, isSearching ? "all" : active),
    [source, filters, isSearching, active],
  );

  const chips = buildFilterChips(filters, (id) =>
    catalogStore.categoryName(id),
  );
  const filtersActive = hasActiveFilters(filters);

  const loading = isSearching
    ? searching
    : catalogStore.loading && !catalogStore.loaded;
  const loadError =
    !isSearching && !catalogStore.loaded && !catalogStore.loading
      ? catalogStore.error
      : null;

  const showCatalogExtras =
    !isSearching && active === "all" && filters.categories.length === 0;

  const resetFilters = () => {
    setFilters(DEFAULT_PRODUCT_FILTERS);
  };

  const getResultCount = (nextFilters: ProductFilters) =>
    applyProductFilters(source, nextFilters, isSearching ? "all" : active).length;

  const openFilters = () => {
    if (!isSearching && active !== "all") {
      setFilters((f) => ({ ...f, categories: [active] }));
      setActive("all");
    }
    setShowFilters(true);
  };

  const handleQuickCategory = (id: string) => {
    setActive(id);

    if (filters.categories.length > 0) {
      setFilters((f) => ({ ...f, categories: [] }));
    }
  };

  const handleRemoveChip = (chip: Parameters<typeof removeFilterChip>[1]) => {
    setFilters((f) => removeFilterChip(f, chip));
  };

  return (
    <div className={`page-wrapper ${styles.page}`}>
      <PageContainer>
        <div
          className={
            hintsOpen
              ? `${styles.searchWrap} ${styles.searchWrapActive}`
              : styles.searchWrap
          }
        >
          <div className={styles.searchBarRow}>
            <SearchBar
              value={query}
              onChange={handleQueryChange}
              placeholder="Что вы ищете?"
              inputRef={inputRef}
              autoFocus={arrivedFromSearch}
              onFocus={handleSearchFocus}
              onKeyDown={handleSearchKeyDown}
            />
          </div>
          <button
            className={
              query.trim()
                ? `${styles.filterBtn} ${styles.filterBtnClear}`
                : styles.filterBtn
            }
            onClick={() =>
              query.trim() ? handleQueryChange("") : openFilters()
            }
            aria-label={query.trim() ? "Очистить поиск" : "Фильтры"}
          >
            <AnimatePresence initial={false}>
              {query.trim() ? (
                <m.span
                  key="clear"
                  className={styles.filterIconWrap}
                  initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                >
                  <FiX size={20} />
                </m.span>
              ) : (
                <m.span
                  key="filters"
                  className={styles.filterIconWrap}
                  initial={{ opacity: 0, rotate: 90, scale: 0.5 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: -90, scale: 0.5 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                >
                  <FiSliders size={20} />
                  {chips.length > 0 && (
                    <span className={styles.filterBadge}>{chips.length}</span>
                  )}
                </m.span>
              )}
            </AnimatePresence>
          </button>

          <AnimatePresence>
            {hintsOpen && (
              <m.div
                key="backdrop"
                className={styles.hintsBackdrop}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => closeHints()}
                aria-hidden="true"
              />
            )}
            {hintsOpen && (
              <m.div
                key="panel"
                className={styles.hintsPanel}
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                {recent.length > 0 && (
                  <section className={styles.hintsSection}>
                    <h3 className={styles.hintsLabel}>Недавние запросы</h3>
                    <ul className={styles.hintsList}>
                      {recent.map((item) => (
                        <li key={item}>
                          <button
                            type="button"
                            className={styles.hintRow}
                            onClick={() => pickSuggestion(item)}
                          >
                            <FiClock size={16} className={styles.hintIcon} />
                            <span className={styles.hintRowText}>{item}</span>
                            <span
                              role="button"
                              tabIndex={0}
                              className={styles.hintRemove}
                              aria-label={`Убрать ${item}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                removeRecent(item);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.stopPropagation();
                                  removeRecent(item);
                                }
                              }}
                            >
                              <FiX size={15} />
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {trending.length > 0 && (
                  <section className={styles.hintsSection}>
                    <h3 className={styles.hintsLabel}>Популярные запросы</h3>
                    <div className={styles.trendingChips}>
                      {trending.map((item) => (
                        <button
                          key={item}
                          type="button"
                          className={styles.trendingChip}
                          onClick={() => pickSuggestion(item)}
                        >
                          <FiSearch size={13} />
                          {item}
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {popularCategories.length > 0 && (
                  <section className={styles.hintsSection}>
                    <h3 className={styles.hintsLabel}>Категории</h3>
                    <ul className={styles.hintsList}>
                      {popularCategories.map((cat) => {
                        const count = Number(cat.productCount ?? 0);
                        return (
                          <li key={cat.id}>
                            <button
                              type="button"
                              className={styles.hintRow}
                              onClick={() => pickCategory(cat.id)}
                            >
                              <span className={styles.hintRowText}>
                                {cat.name}
                              </span>
                              <span className={styles.hintRowMeta}>
                                {count > 0
                                  ? `${count} ${pluralizeProducts(count)}`
                                  : "Скоро"}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {recent.length === 0 &&
                  trending.length === 0 &&
                  popularCategories.length === 0 && (
                    <p className={styles.hintsEmpty}>
                      Начните вводить запрос — подсказки появятся здесь.
                    </p>
                  )}
              </m.div>
            )}
          </AnimatePresence>
        </div>

        {!isSearching &&
          !loadError &&
          (loading ? (
            <div className={styles.categoriesSkeleton}>
              <ChipRowSkeleton count={5} />
            </div>
          ) : (
            <CategoriesScroll active={active} onChange={handleQuickCategory} />
          ))}

        {!loadError && (
          <ProductFilterChips
            chips={chips}
            onRemove={handleRemoveChip}
            onReset={resetFilters}
          />
        )}

        {showCatalogExtras && !loadError && (
          <div className={styles.banners}>
            {loading ? <PromoSliderSkeleton /> : <PromoSlider />}
          </div>
        )}

        {loadError ? (
          <div className={styles.errorState}>
            <p className={styles.errorTitle}>Не удалось загрузить</p>
            <p className={styles.errorText}>
              Проверьте подключение к интернету и попробуйте ещё раз.
            </p>
            <button
              type="button"
              className={styles.retryBtn}
              onClick={() => void catalogStore.load(true)}
            >
              Повторить
            </button>
          </div>
        ) : loading ? (
          <section className={styles.gridSection}>
            <Skeleton
              width={172}
              height={26}
              radius={7}
              className={styles.sectionTitleSkeleton}
            />
            <ProductGridSkeleton count={6} />
          </section>
        ) : filtered.length > 0 ? (
          <section className={styles.gridSection}>
            <h2 className={styles.sectionTitle}>
              {isSearching || filtersActive
                ? `Найдено ${filtered.length}`
                : active !== "all"
                  ? catalogStore.categoryName(active)
                  : "Популярное"}
            </h2>
            <FeaturedProducts products={filtered} variant="grid" />
            <div ref={sentinelRef} />
            {catalogStore.productsLoadingMore && (
              <p className={styles.loadMoreSpinner}>Загрузка…</p>
            )}
          </section>
        ) : (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>
              {isSearching ? "Ничего не найдено" : "Ничего не нашлось"}
            </p>
            <p className={styles.emptyText}>
              {isSearching
                ? "Попробуйте изменить запрос или убрать часть фильтров."
                : "Попробуйте изменить цену или убрать часть фильтров."}
            </p>
            <div className={styles.emptyActions}>
              {filtersActive && (
                <button
                  type="button"
                  className={styles.emptyBtn}
                  onClick={resetFilters}
                >
                  Сбросить фильтры
                </button>
              )}
              {isSearching && (
                <button
                  type="button"
                  className={styles.emptyBtnGhost}
                  onClick={() => handleQueryChange("")}
                >
                  Очистить поиск
                </button>
              )}
            </div>
          </div>
        )}
      </PageContainer>

      <ProductFiltersSheet
        open={showFilters}
        onClose={() => setShowFilters(false)}
        products={source}
        categories={catalogStore.categories}
        filters={filters}
        onChange={setFilters}
        getResultCount={getResultCount}
      />
    </div>
  );
});

export default DiscoverPage;
