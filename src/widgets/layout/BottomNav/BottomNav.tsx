import { useCallback, useMemo, useRef, useState } from "react";
import { m, useMotionValue, animate, type PanInfo } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { FiGrid, FiHome, FiUser } from "react-icons/fi";
import { AiTwotoneShop } from "react-icons/ai";
import styles from "./BottomNav.module.scss";

interface NavItem {
  key: string;
  path: string;
  label: string;
  icon: React.ReactNode;
}

const ITEMS: NavItem[] = [
  { key: "home", path: "/", label: "Главная", icon: <FiHome strokeWidth={1.5} /> },
  { key: "catalog", path: "/discover", label: "Каталог", icon: <FiGrid strokeWidth={1.5} /> },
  { key: "stores", path: "/stores", label: "Магазины", icon: <AiTwotoneShop /> },
  { key: "profile", path: "/profile", label: "Профиль", icon: <FiUser strokeWidth={1.5} /> },
];

const SPRING = { type: "spring" as const, stiffness: 500, damping: 35, mass: 0.8 };

/**
 * Плавающая навигация с перетаскиваемым активным переключателем.
 *
 * Механика:
 *  — при нажатии на иконку slider плавно перемещается к ней;
 *  — при drag пальцем slider следует за пальцем, а после отпускания
 *    пружинно фиксируется на ближайшей вкладке и переключает маршрут;
 *  — индикатор всегда синхронизирован с react-router (location.pathname);
 *  — prefers-reduced-motion: пружины заменяются на мгновенный переход.
 */
function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const navRef = useRef<HTMLDivElement>(null);

  // Индекс активной вкладки — из маршрута.
  const activeIndex = useMemo(() => {
    const i = ITEMS.findIndex((item) =>
      item.path === "/"
        ? location.pathname === "/"
        : location.pathname.startsWith(item.path),
    );
    return i >= 0 ? i : 0;
  }, [location.pathname]);

  // Слайдер: позиция в пикселях (left), ширина = 1/4 панели.
  const [thumbWidth, setThumbWidth] = useState(0);
  const thumbX = useMotionValue(0);
  const [dragging, setDragging] = useState(false);

  // Инициализация размера при монтировании панели.
  const onPanelMount = useCallback(
    (el: HTMLDivElement | null) => {
      (navRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
      if (!el) return;
      const w = el.offsetWidth;
      setThumbWidth(w / ITEMS.length);
      thumbX.set((activeIndex * w) / ITEMS.length);
    },
    [activeIndex, thumbX],
  );

  // Реагируем на смену маршрута: слайдер плавно переезжает.
  const goTo = useCallback(
    (index: number) => {
      const el = navRef.current;
      if (!el) return;
      const target = (index * el.offsetWidth) / ITEMS.length;
      animate(thumbX, target, SPRING);
      if (index !== activeIndex) {
        navigate(ITEMS[index].path);
      }
    },
    [activeIndex, navigate, thumbX],
  );

  // При смене маршрута (например, «Назад») — слайдер обновляется.
  const lastRouteIndex = useRef(activeIndex);
  if (lastRouteIndex.current !== activeIndex && !dragging) {
    lastRouteIndex.current = activeIndex;
    const el = navRef.current;
    if (el) {
      animate(thumbX, (activeIndex * el.offsetWidth) / ITEMS.length, SPRING);
    }
  }

  // ── Drag-механика: пальцем двигаем слайдер ─────────────────────────
  const onDragStart = useCallback(() => {
    setDragging(true);
  }, []);

  const onDrag = useCallback(
    (_: unknown, info: PanInfo) => {
      const el = navRef.current;
      if (!el || !thumbWidth) return;
      const raw = thumbX.get() + info.delta.x;
      const max = el.offsetWidth - thumbWidth;
      thumbX.set(Math.max(0, Math.min(raw, max)));
    },
    [thumbX, thumbWidth],
  );

  const onDragEnd = useCallback(
    (_: unknown, info: PanInfo) => {
      setDragging(false);
      const el = navRef.current;
      if (!el || !thumbWidth) return;
      // Ближайшая вкладка к текущей позиции слайдера (+ учёт velocity).
      const raw = thumbX.get() + info.velocity.x * 0.15;
      const clamped = Math.max(0, Math.min(raw, el.offsetWidth - thumbWidth));
      const slot = thumbWidth || el.offsetWidth / ITEMS.length;
      const nearest = Math.round(clamped / slot);
      const target = Math.max(0, Math.min(nearest, ITEMS.length - 1));
      goTo(target);
    },
    [goTo, thumbX, thumbWidth],
  );

  return (
    <m.div
      ref={onPanelMount}
      className={styles.panel}
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Активный переключатель — плавающая капсула под пальцем */}
      <m.div
        className={styles.thumb}
        style={{ x: thumbX, width: thumbWidth || "25%" }}
        drag="x"
        dragConstraints={navRef}
        dragElastic={0.08}
        dragMomentum={false}
        onDragStart={onDragStart}
        onDrag={onDrag}
        onDragEnd={onDragEnd}
        whileTap={{ scale: 0.94 }}
        transition={SPRING}
      />

      {/* Иконки — не двигаются, только меняют цвет */}
      {ITEMS.map((item, i) => (
        <button
          key={item.key}
          type="button"
          className={`${styles.iconBtn} ${i === activeIndex ? styles.iconBtnActive : ""}`}
          onClick={() => goTo(i)}
          aria-label={item.label}
          aria-current={i === activeIndex ? "page" : undefined}
        >
          <m.span
            className={styles.iconWrap}
            animate={{ scale: i === activeIndex ? 1.08 : 1 }}
            transition={SPRING}
          >
            {item.icon}
          </m.span>
        </button>
      ))}
    </m.div>
  );
}

export default BottomNav;
