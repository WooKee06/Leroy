import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiCheck, FiX } from "react-icons/fi";
import ModalSheet from "@shared/ui/ModalSheet/ModalSheet";
import type { Category, Product } from "@shared/api/models";
import {
  DEFAULT_PRODUCT_FILTERS,
  RATING_OPTIONS,
  SORT_OPTIONS,
  collectColors,
  collectSizes,
  pluralizeProducts,
  type ProductFilters,
  type SortBy,
} from "@shared/lib/productFilters";
import styles from "./ProductFiltersSheet.module.scss";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Товары, по которым строятся доступные цвета и размеры. */
  products: Product[];
  categories: Category[];
  filters: ProductFilters;
  onChange: (next: ProductFilters) => void;
  getResultCount: (next: ProductFilters) => number;
}

function isLightColor(hex: string): boolean {
  const value = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) return true;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}

/**
 * Задержка применения фильтров после начала закрытия шторки: exit-анимация
 * успевает раскрутиться, тяжёлая пересборка сетки не starving-ит первые кадры.
 * 150 мс ≈ 75% длительности exit (200 мс) — сетка обновляется под исчезающим
 * скримом, как в нативных iOS-шторках.
 */
const DEFERRED_APPLY_MS = 150;

type ContentProps = {
  onClose: () => void;
  /** Применение фильтров к родителю (тяжёлое: пересборка сетки). */
  onApply: (next: ProductFilters) => void;
  /** Регистрирует актуальное применение черновика для отложенного вызова. */
  registerApply: (fn: () => void) => void;
  /** Товары, по которым строятся доступные цвета и размеры. */
  products: Product[];
  categories: Category[];
  initialFilters: ProductFilters;
  getResultCount: (next: ProductFilters) => number;
};

function ProductFiltersContent({
  onClose,
  onApply,
  registerApply,
  products,
  categories,
  initialFilters,
  getResultCount,
}: ContentProps) {
  // Черновик живёт внутри контента и инициализируется при монтировании:
  // один рендер на открытие, без синхронного сброса в useLayoutEffect.
  const [filters, setFilters] = useState(initialFilters);
  const allColors = useMemo(() => collectColors(products), [products]);
  const allSizes = useMemo(() => collectSizes(products), [products]);

  // Родитель закрывает шторку сам; актуальный черновик он применяет через
  // этот колбэк ПОСЛЕ старта exit-анимации (deferred, см. обёртку ниже).
  useEffect(() => {
    registerApply(() => onApply(filters));
  }, [registerApply, onApply, filters]);

  // Локальный синоним: весь JSX ниже пишет изменения в черновик.
  const onChange = setFilters;

  const toggleCategory = (id: string) => {
    if (id === "all") {
      onChange({ ...filters, categories: [] });
      return;
    }
    onChange({
      ...filters,
      categories: filters.categories.includes(id)
        ? filters.categories.filter((c) => c !== id)
        : [...filters.categories, id],
    });
  };

  const toggleColor = (name: string) => {
    onChange({
      ...filters,
      colors: filters.colors.includes(name)
        ? filters.colors.filter((c) => c !== name)
        : [...filters.colors, name],
    });
  };

  const toggleSize = (size: string) => {
    onChange({
      ...filters,
      sizes: filters.sizes.includes(size)
        ? filters.sizes.filter((s) => s !== size)
        : [...filters.sizes, size],
    });
  };

  const applyAndClose = () => onClose();
  const resultCount = getResultCount(filters);

  return (
    <>
      <div className={styles.sheetHeader}>
        <span className={styles.sheetHandle} />
        <div className={styles.sheetTitleRow}>
          <h3 className={styles.sheetTitle}>Фильтры</h3>
          <div className={styles.sheetHeaderActions}>
            <button
              type="button"
              className={styles.sheetReset}
              onClick={() => onChange(DEFAULT_PRODUCT_FILTERS)}
            >
              Сбросить
            </button>
            <button
              className={styles.sheetClose}
              onClick={applyAndClose}
              aria-label="Закрыть"
            >
              <FiX size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className={styles.sheetBody}>
        <div className={styles.sheetSection}>
          <span className={styles.sheetSectionTitle}>Сортировка</span>
          <div className={styles.options}>
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={
                  filters.sortBy === opt.value
                    ? styles.optionActive
                    : styles.option
                }
                onClick={() =>
                  onChange({
                    ...filters,
                    sortBy: opt.value as SortBy,
                  })
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.sheetSection}>
          <span className={styles.sheetSectionTitle}>Категория</span>
          <div className={styles.options}>
            <button
              type="button"
              className={
                filters.categories.length === 0
                  ? styles.optionActive
                  : styles.option
              }
              onClick={() => toggleCategory("all")}
            >
              Все
            </button>
            {categories
              .filter((c) => c.id !== "all")
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={
                    filters.categories.includes(cat.id)
                      ? styles.optionActive
                      : styles.option
                  }
                  onClick={() => toggleCategory(cat.id)}
                >
                  {cat.name}
                </button>
              ))}
          </div>
        </div>

        <div className={styles.sheetSection}>
          <span className={styles.sheetSectionTitle}>Цена, ₽</span>
          <div className={styles.priceRow}>
            <label className={styles.priceField}>
              <span className={styles.priceLabel}>От</span>
              <input
                className={styles.priceInput}
                inputMode="numeric"
                placeholder="0"
                value={filters.priceMin}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    priceMin: e.target.value.replace(/\D/g, "").slice(0, 7),
                  })
                }
              />
            </label>
            <span className={styles.priceDash}>—</span>
            <label className={styles.priceField}>
              <span className={styles.priceLabel}>До</span>
              <input
                className={styles.priceInput}
                inputMode="numeric"
                placeholder="∞"
                value={filters.priceMax}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    priceMax: e.target.value.replace(/\D/g, "").slice(0, 7),
                  })
                }
              />
            </label>
          </div>
        </div>

        {allColors.length > 0 && (
          <div className={styles.sheetSection}>
            <span className={styles.sheetSectionTitle}>Цвет</span>
            <div className={styles.colorGrid}>
              {allColors.map((color) => {
                const selected = filters.colors.includes(color.name);
                return (
                  <button
                    key={color.name}
                    type="button"
                    className={
                      selected ? styles.colorItemActive : styles.colorItem
                    }
                    onClick={() => toggleColor(color.name)}
                    aria-pressed={selected}
                    title={color.name}
                  >
                    <span
                      className={styles.colorSwatch}
                      style={{
                        background: color.hex,
                        color: isLightColor(color.hex) ? "#111111" : "#ffffff",
                      }}
                    >
                      {selected && <FiCheck size={14} />}
                    </span>
                    <span className={styles.colorName}>{color.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {allSizes.length > 0 && (
          <div className={styles.sheetSection}>
            <span className={styles.sheetSectionTitle}>Размер</span>
            <div className={styles.options}>
              {allSizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={
                    filters.sizes.includes(size)
                      ? styles.optionActive
                      : styles.option
                  }
                  onClick={() => toggleSize(size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.sheetSection}>
          <span className={styles.sheetSectionTitle}>Рейтинг</span>
          <div className={styles.options}>
            {RATING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={
                  filters.minRating === opt.value
                    ? styles.optionActive
                    : styles.option
                }
                onClick={() =>
                  onChange({
                    ...filters,
                    minRating:
                      filters.minRating === opt.value ? null : opt.value,
                  })
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.sheetSection}>
          <span className={styles.sheetSectionTitle}>Показывать</span>
          <div className={styles.options}>
            <button
              type="button"
              className={
                filters.onlyDiscount ? styles.optionActive : styles.option
              }
              onClick={() =>
                onChange({
                  ...filters,
                  onlyDiscount: !filters.onlyDiscount,
                })
              }
            >
              Только со скидкой
            </button>
            <button
              type="button"
              className={filters.onlyNew ? styles.optionActive : styles.option}
              onClick={() =>
                onChange({ ...filters, onlyNew: !filters.onlyNew })
              }
            >
              Только новинки
            </button>
          </div>
        </div>
      </div>

      <div className={styles.sheetFooter}>
        <button
          type="button"
          className={styles.doneBtn}
          onClick={applyAndClose}
        >
          Показать {resultCount} {pluralizeProducts(resultCount)}
        </button>
      </div>
    </>
  );
}

export default function ProductFiltersSheet({
  open,
  onClose,
  products,
  categories,
  filters,
  onChange,
  getResultCount,
}: Props) {
  // Родитель закрывает шторку мгновенно, а тяжёлое применение фильтров
  // (пересборка всей сетки товаров) выполняет после старта exit-анимации:
  // синхронный onChange вместе с onClose блокировал первый кадр закрытия
  // (замер на discover: ~550 мс до первого кадра из-за рендера сетки).
  const applyRef = useRef<(() => void) | null>(null);

  const registerApply = useCallback((fn: () => void) => {
    applyRef.current = fn;
  }, []);

  const closeWithApply = useCallback(() => {
    onClose();
    const apply = applyRef.current;
    if (apply) window.setTimeout(apply, DEFERRED_APPLY_MS);
  }, [onClose]);

  return (
    <ModalSheet
      open={open}
      onClose={closeWithApply}
      ariaLabel="Фильтры и сортировка"
      className={styles.sheet}
      zIndex={100}
    >
      {open && (
        <ProductFiltersContent
          onClose={closeWithApply}
          onApply={onChange}
          registerApply={registerApply}
          products={products}
          categories={categories}
          initialFilters={filters}
          getResultCount={getResultCount}
        />
      )}
    </ModalSheet>
  );
}
