import { useLocation, useNavigate } from "react-router-dom";
import { m } from "framer-motion";
import { FiGrid, FiHome, FiUser } from "react-icons/fi";
import { AiTwotoneShop } from "react-icons/ai";
import { SPRING } from "@shared/lib/motion";
import styles from "./BottomNav.module.scss";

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

/**
 * Пилюля активной вкладки — shared element (layoutId): framer сам
 * анимирует один и тот же элемент между кнопками. Никаких измерений
 * DOM (offsetLeft) и императивных animate() — только композитор.
 */
function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  const getActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <m.nav
      className={styles.bottomNav}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {items.map((item) => {
        const active = getActive(item.path);
        const itemClass = [
          styles.bottomNavItem,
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
            {/* Пилюля рисуется только в активной кнопке — layoutId
                переносит её между слотами при переключении. */}
            {active && (
              <m.span
                layoutId="bottom-nav-pill"
                className={styles.thumb}
                transition={SPRING}
              />
            )}

            <span className={styles.bottomNavItemIcon}>
              {item.icon(active)}
            </span>

            <span className={styles.bottomNavItemLabel}>{item.label}</span>
          </button>
        );
      })}
    </m.nav>
  );
}

export default BottomNav;
