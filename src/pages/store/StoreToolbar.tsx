import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FiSliders } from "react-icons/fi";
import SearchBar from "@shared/ui/SearchBar";
import ProductFilterChips from "@shared/ui/ProductFilterChips";
import type { FilterChip } from "@shared/lib/productFilters";
import styles from "./StoreToolbar.module.scss";

interface Props {
  visible: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  activeFilters: number;
  onOpenFilters: () => void;
  chips: FilterChip[];
  onRemoveChip: (chip: FilterChip) => void;
  onResetFilters: () => void;
}

/**
 * Плавающая панель поиска и фильтров на странице магазина.
 *
 * Фиксируется ровно под шапкой (высота шапки измеряется в рантайме,
 * т.к. она зависит от safe-area) и выезжает из-под неё, когда
 * пользователь доскроллил до сетки товаров. Пока открыт фильтр-шит,
 * панель остаётся на месте — шторка рендерится поверх через портал.
 */
export default function StoreToolbar({
  visible,
  query,
  onQueryChange,
  activeFilters,
  onOpenFilters,
  chips,
  onRemoveChip,
  onResetFilters,
}: Props) {
  const [top, setTop] = useState(74);

  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const measure = () => setTop(header.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className={styles.toolbar}
          style={{ top }}
          initial={{ y: "-115%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-115%", opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
        >
          <div className={styles.inner}>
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

            <div className={styles.chipsWrap}>
              <ProductFilterChips
                chips={chips}
                onRemove={onRemoveChip}
                onReset={onResetFilters}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
