import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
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
  { key: "home", path: "/", label: "Главная", icon: () => <FiHome strokeWidth={1.7} /> },
  { key: "catalog", path: "/discover", label: "Каталог", icon: () => <FiGrid strokeWidth={1.7} /> },
  { key: "stores", path: "/stores", label: "Магазины", icon: () => <AiTwotoneShop strokeWidth={1.7} /> },
  { key: "profile", path: "/profile", label: "Профиль", icon: () => <FiUser strokeWidth={1.7} /> },
];

/**
 * Навбар без подписей — только иконки (подписи под иконками убраны:
 * название и так читается из иконки, а бар стал чище).
 *
 * Пилюля — shared element (layoutId): domMax включает layout-анимации,
 * поэтому пилюля реально ЛЕТИТ между слотами со спрингом, а не
 * телепортируется. При посадке мягко «раздувается» (scale 0.7 → 1),
 * иконка активной вкладки подпрыгивает (scale 0.55 → 1).
 */
function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  /**
   * Навбар появляется со spring-сдвигом (y: 14 → 0). Если пилюля
   * зарегистрируется раньше, её «нулевая» позиция запечётся со смещением
   * родителя — первый перелёт стартует из неверной точки. Shared element
   * включаем только после посадки навбара, до этого рисуем статичный фон.
   */
  const [settled, setSettled] = useState(false);

  const getActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <m.nav
      className={styles.bottomNav}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 14 }}
      transition={{
        y: { type: "spring", stiffness: 380, damping: 30 },
        opacity: { duration: 0.2 },
      }}
      onAnimationComplete={() => setSettled(true)}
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
            {/* Пилюля рисуется только в активной кнопке: layoutId
                переносит её между слотами (настоящий полёт — domMax).
                До посадки навбара — статичный фон без layoutId. */}
            {active &&
              (settled ? (
                <m.span
                  layoutId="bottom-nav-pill"
                  className={styles.thumb}
                  initial={{ scale: 0.7, opacity: 0.4 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRING}
                />
              ) : (
                <span className={styles.thumb} />
              ))}

            {/* Иконка: при активации подпрыгивает (scale + лёгкий y). */}
            <span className={styles.bottomNavItemIcon}>
              {active ? (
                <m.span
                  key="icon-on"
                  className={styles.iconPop}
                  initial={{ scale: 0.55, y: 2 }}
                  animate={{ scale: 1, y: 0 }}
                  transition={SPRING}
                >
                  {item.icon(active)}
                </m.span>
              ) : (
                item.icon(false)
              )}
            </span>
          </button>
        );
      })}
    </m.nav>
  );
}

export default BottomNav;
