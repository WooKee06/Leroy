import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiSliders, FiArrowRight } from "react-icons/fi";
import { observer } from "mobx-react-lite";
import type { Product } from "@shared/api/models";
import { catalogStore } from "@shared/stores/catalogStore";
import SearchBar from "@shared/ui/SearchBar";
import PageContainer from "@shared/ui/PageContainer";
import SoonBadge from "@shared/ui/SoonBadge";
import { ProductGridSkeleton } from "@shared/ui/ProductSkeletons";
import HeroSection from "@widgets/home/HeroSection/HeroSection";

import BalanceCard from "@widgets/home/BalanceCard/BalanceCard";
import ReferralBanner from "@widgets/home/ReferralBanner/ReferralBanner";

import FeaturedProducts from "@widgets/home/FeaturedProducts/FeaturedProducts";
import styles from "./HomePage.module.scss";

type FilterId = "all" | "hot" | "new" | "deals" | "stars";

const filters: { id: FilterId; label: string; soon?: boolean }[] = [
  { id: "all", label: "Все" },
  { id: "hot", label: "Hot" },
  { id: "new", label: "New" },
  { id: "deals", label: "Deals" },
  { id: "stars", label: "За Stars", soon: true },
];

function matchesFilter(product: Product, filter: FilterId): boolean {
  switch (filter) {
    case "hot":
      return !!product.isFeatured;
    case "new":
      return !!product.isNew;
    case "deals":
      return typeof product.originalPrice === "number";
    case "stars":
      return product.seller.verified;
    default:
      return true;
  }
}

function HomePage() {
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState<FilterId>("all");

  useEffect(() => {
    // Данные уже стартуют в BootSplash; здесь — страховка (load() идемпотентен:
    // если каталог уже грузится/загружен, повторный вызов ничего не делает).
    void catalogStore.load();
  }, []);

  const categoryProducts = catalogStore.products;

  const filteredProducts = useMemo(
    () => categoryProducts.filter((p) => matchesFilter(p, activeFilter)),
    [categoryProducts, activeFilter],
  );

  const featured = useMemo(
    () => filteredProducts.find((p) => p.isFeatured) ?? filteredProducts[0],
    [filteredProducts],
  );

  return (
    <div className="page-wrapper">
      <PageContainer>
        <HeroSection>
          <SearchBar
            value=""
            onChange={() => {}}
            placeholder="Что вы ищете?"
            onFocus={() => navigate("/discover", { state: { fromSearch: true } })}
            trailing={
              <FiSliders
                onClick={() => navigate("/discover")}
                aria-label="Фильтры"
                size={20}
              />
            }
          />
        </HeroSection>

        {/* <QuickActions /> */}
        <BalanceCard />
        <ReferralBanner />
      </PageContainer>
      <PageContainer>
        <div className={styles.productsHeader}>
          <h2 className={styles.productsTitle}>Популярные товары</h2>
          <button
            className={styles.seeAll}
            onClick={() => navigate("/discover")}
            aria-label="Все товары"
          >
            Все
            <FiArrowRight size={14} />
          </button>
        </div>

        <div
          className={styles.filterChips}
          role="tablist"
          aria-label="Фильтры товаров"
        >
          {filters.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={activeFilter === f.id}
              aria-disabled={f.soon}
              disabled={f.soon}
              className={
                activeFilter === f.id
                  ? `${styles.filterChip} ${styles.filterChipActive}`
                  : f.soon
                    ? `${styles.filterChip} ${styles.filterChipSoon}`
                    : styles.filterChip
              }
              onClick={() => {
                if (!f.soon) setActiveFilter(f.id);
              }}
            >
              {f.label}
              {f.soon && <SoonBadge />}
            </button>
          ))}
        </div>

        {!catalogStore.loaded && catalogStore.loading ? (
          <ProductGridSkeleton count={6} />
        ) : (
          <FeaturedProducts
            products={filteredProducts.filter((p) => p.id !== featured?.id)}
            variant="grid"
          />
        )}
      </PageContainer>
    </div>
  );
}

export default observer(HomePage);
