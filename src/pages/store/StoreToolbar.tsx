import { FiSliders } from "react-icons/fi";
import SearchBar from "@shared/ui/SearchBar";
import ProductFilterChips from "@shared/ui/ProductFilterChips";
import type { FilterChip } from "@shared/lib/productFilters";
import styles from "./StoreToolbar.module.scss";

interface Props {
  query: string;
  onQueryChange: (value: string) => void;
  activeFilters: number;
  onOpenFilters: () => void;
  chips: FilterChip[];
  onRemoveChip: (chip: FilterChip) => void;
  onResetFilters: () => void;
}

/**
 * Панель поиска и фильтров на странице магазина: обычный блок
 * в потоке страницы, сразу под табами. Без фиксации к верху.
 */
export default function StoreToolbar({
  query,
  onQueryChange,
  activeFilters,
  onOpenFilters,
  chips,
  onRemoveChip,
  onResetFilters,
}: Props) {
  return (
    <div className={styles.toolbar}>
      <div className={styles.row}>
        <SearchBar
          value={query}
          onChange={onQueryChange}
          placeholder="Искать в магазине"
        />
        <button
          type="button"
          className={
            activeFilters > 0
              ? `${styles.filterBtn} ${styles.filterBtnActive}`
              : styles.filterBtn
          }
          onClick={onOpenFilters}
          aria-label="Фильтры"
        >
          <FiSliders size={20} />
          {activeFilters > 0 && (
            <span className={styles.filterBadge}>{activeFilters}</span>
          )}
        </button>
      </div>

      <ProductFilterChips
        chips={chips}
        onRemove={onRemoveChip}
        onReset={onResetFilters}
      />
    </div>
  );
}
