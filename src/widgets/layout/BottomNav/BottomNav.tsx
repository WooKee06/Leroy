import { useCallback, useEffect, useMemo, useRef } from "react";
import { m, useMotionValue, animate } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { FiGrid, FiHome, FiUser } from "react-icons/fi";
import { observer } from "mobx-react-lite";
import { cartStore } from "@shared/stores/cartStore";
import styles from "./BottomNav.module.scss";
import { AiTwotoneShop } from "react-icons/ai";

interface NavItem {
  key: string;
  path: string;
  label: string;
  icon: (active: boolean) => React.ReactNode;
}

const items: NavItem[] = [
  { key: "home", path: "/", label: "Главная", icon: () => <FiHome strokeWidth={1} /> },
  { key: "catalog", path: "/discover", label: "Каталог", icon: () => <FiGrid strokeWidth={1} /> },
  { key: "stores", path: "/stores", label: "Магазины", icon: () => <AiTwotoneShop strokeWidth={1} /> },
  { key: "profile", path: "/profile", label: "Профиль", icon: () => <FiUser strokeWidth={1} /> },
];

/** Плавная кривая: быстрый старт, мягкое торможение — как tab bar в iOS. */
const EASE = [0.3, 0.9, 0.4, 1] as const;

function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const navRef = useRef<HTMLElement>(null);
  const slotW = useRef(0);

  // Motion value — пиксели, не проценты: композитор не пересчитывает.
  const thumbX = useMotionValue(0);

  const activeIndex = useMemo(
    () =>
      items.findIndex((item) =>
        item.path === "/"
          ? location.pathname === "/"
          : location.pathname.startsWith(item.path),
      ),
    [location.pathname],
  );

  const idx = activeIndex >= 0 ? activeIndex : 0;

  // Позиция тумблера = позиция самой кнопки — не вычисляем математикой,
  // а измеряем реальный DOM. Тумблер всегда точно под иконкой.
  const getThumbTarget = useCallback(
    (index: number): number => {
      const el = navRef.current;
      if (!el) return index * slotW.current;
      const btn = el.querySelectorAll("button")[index];
      if (!btn) return index * slotW.current;
      // offsetLeft кнопки относительно nav; тумблер имеет left: 3px,
      // вычитаем его чтобы получить правильный x.
      return btn.offsetLeft - 3;
    },
    [],
  );

  // Стартовая позиция после монтирования.
  useEffect(() => {
    thumbX.set(getThumbTarget(idx));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // При смене маршрута — imperative animate: старт мгновенный.
  useEffect(() => {
    animate(thumbX, getThumbTarget(idx), { duration: 0.32, ease: EASE });
  }, [idx, getThumbTarget, thumbX]);

  const getActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  const cartCount = cartStore.totalCount;

  return (
    <m.nav
      ref={navRef}
      className={styles.bottomNav}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Тумблер — скользит под активную иконку */}
      <m.div
        className={styles.thumb}
        style={{ x: thumbX }}
        initial={false}
      />

      {items.map((item) => {
        const active = getActive(item.path);
        const isCenter = item.key === "discover";

        const itemClass = [
          styles.bottomNavItem,
          isCenter ? styles.bottomNavItemCenter : "",
          active ? styles.bottomNavItemActive : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <button
            key={item.key}
            className={itemClass}
            onClick={() => navigate(item.path)}
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
          >
            <span className={styles.bottomNavItemIcon}>
              {item.icon(active)}
            </span>

            {item.key === "cart" && cartCount > 0 && (
              <span className={styles.bottomNavBadge}>{cartCount}</span>
            )}
          </button>
        );
      })}
    </m.nav>
  );
}

export default observer(BottomNav);
