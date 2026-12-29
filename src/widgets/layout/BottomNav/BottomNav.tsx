import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { m, useMotionValue, animate } from "framer-motion";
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

const SPRING = { type: "spring" as const, stiffness: 480, damping: 34 };

/**
 * Плавающая навигация с перетаскиваемым слайдером.
 *
 * Перетаскивание реализовано через pointer events (не framer drag) —
 * полный контроль над скоростью и ноль накладных расходов.
 */
function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  const panelRef = useRef<HTMLDivElement>(null);
  const [slotW, setSlotW] = useState(80);
  const thumbX = useMotionValue(0);
  const [dragging, setDragging] = useState(false);
  const dragStartX = useRef(0);
  const thumbStartX = useRef(0);

  const activeIndex = useMemo(() => {
    const i = ITEMS.findIndex((item) =>
      item.path === "/"
        ? location.pathname === "/"
        : location.pathname.startsWith(item.path),
    );
    return i >= 0 ? i : 0;
  }, [location.pathname]);

  // Замер при монтировании.
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const w = el.offsetWidth / ITEMS.length;
    setSlotW(w);
    thumbX.set(activeIndex * w);
  }, [activeIndex, thumbX]);

  // Синхронизация с маршрутом (кнопка «Назад», переходы из UI).
  useEffect(() => {
    if (dragging) return;
    const el = panelRef.current;
    if (!el) return;
    const w = el.offsetWidth / ITEMS.length;
    setSlotW(w);
    animate(thumbX, activeIndex * w, SPRING);
  }, [activeIndex, dragging, thumbX]);

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= ITEMS.length) return;
      animate(thumbX, index * slotW, SPRING);
      if (index !== activeIndex) navigate(ITEMS[index].path);
    },
    [activeIndex, navigate, slotW, thumbX],
  );

  // ── Pointer events: чистое перетаскивание ─────────────────────────
  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragging(true);
      dragStartX.current = e.clientX;
      thumbStartX.current = thumbX.get();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [thumbX],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging) return;
      e.preventDefault();
      const dx = e.clientX - dragStartX.current;
      const raw = thumbStartX.current + dx;
      const max = (ITEMS.length - 1) * slotW;
      thumbX.set(Math.max(0, Math.min(raw, max)));
    },
    [dragging, slotW, thumbX],
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging) return;
      e.preventDefault();
      setDragging(false);
      const current = thumbX.get();
      const nearest = Math.max(
        0,
        Math.min(Math.round(current / slotW), ITEMS.length - 1),
      );
      goTo(nearest);
    },
    [dragging, goTo, slotW, thumbX],
  );

  return (
    <m.div
      ref={panelRef}
      className={styles.panel}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Слайдер */}
      <m.div
        className={styles.thumb}
        style={{ x: thumbX, width: slotW }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />

      {/* Иконки */}
      {ITEMS.map((item, i) => (
        <button
          key={item.key}
          type="button"
          className={`${styles.icon} ${i === activeIndex ? styles.iconActive : ""}`}
          onClick={() => goTo(i)}
          aria-label={item.label}
          aria-current={i === activeIndex ? "page" : undefined}
        >
          {item.icon}
        </button>
      ))}
    </m.div>
  );
}

export default BottomNav;
