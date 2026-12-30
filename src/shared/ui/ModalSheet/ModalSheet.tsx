import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, m } from "framer-motion";
import styles from "./ModalSheet.module.scss";

let lockCount = 0;
let prevOverflow = "";
let prevPaddingRight = "";

function lockScroll() {
  if (typeof document === "undefined") return;
  if (lockCount === 0) {
    const body = document.body;
    prevOverflow = body.style.overflow;
    prevPaddingRight = body.style.paddingRight;
    // Compensate scrollbar width to avoid layout shift on desktop.
    const gap = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (gap > 0) body.style.paddingRight = `${gap}px`;
  }
  lockCount += 1;
}

function unlockScroll() {
  if (typeof document === "undefined") return;
  if (lockCount <= 0) return;
  lockCount -= 1;
  if (lockCount === 0) {
    const body = document.body;
    body.style.overflow = prevOverflow;
    body.style.paddingRight = prevPaddingRight;
  }
}

// ── Escape: закрывается только самый верхний слой ──────────────────────────
// Один глобальный listener на всё приложение. Каждое открытое окно
// регистрирует свой close; Escape уходит только верхнему. Это же
// используется ImageCropModal — иначе Esc одновременно закрывал бы
// и кроппер, и шторку под ним.
interface EscapeLayer {
  close: () => void;
}

const escapeStack: EscapeLayer[] = [];
let escapeListenerAttached = false;

function ensureEscapeListener() {
  if (escapeListenerAttached || typeof window === "undefined") return;
  escapeListenerAttached = true;
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || escapeStack.length === 0) return;
    escapeStack[escapeStack.length - 1].close();
  });
}

/** Регистрирует слой, закрываемый по Escape. Возвращает функцию снятия. */
export function registerEscapeLayer(close: () => void): () => void {
  ensureEscapeListener();
  const entry: EscapeLayer = { close };
  escapeStack.push(entry);
  return () => {
    const i = escapeStack.indexOf(entry);
    if (i >= 0) escapeStack.splice(i, 1);
  };
}

type Props = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  ariaLabel?: string;
  className?: string;
  /** z-index for backdrop; sheet gets +1. Defaults to 100. */
  zIndex?: number;
};

export default function ModalSheet({
  open,
  onClose,
  children,
  ariaLabel,
  className,
  zIndex = 100,
}: Props) {
  const lockedRef = useRef(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open && !lockedRef.current) {
      lockScroll();
      lockedRef.current = true;
    }
    if (!open && lockedRef.current) {
      // Unlock is handled by onExitComplete; keep locked during exit animation.
    }
  }, [open]);

  // Escape: только верхний слой. Слой регистрируется один раз на открытие
  // (deps [open]) — иначе перерендеры родителя с инлайн-лямбдами меняли бы
  // порядок стека. Актуальный onClose берётся через ref.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    return registerEscapeLayer(() => onCloseRef.current());
  }, [open]);

  // Фокус: сразу после коммита (эффект после отрисовки, первый кадр не
  // блокирует) фокус уходит на шторку — скринридеры и клавиатура работают
  // с ней, а не с фоном. На выходе возвращаем фокус тому, кто открыл окно.
  useEffect(() => {
    if (!open) return;
    const active =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    restoreFocusRef.current = active;
    sheetRef.current?.focus();
    return () => {
      if (document.activeElement === sheetRef.current) sheetRef.current?.blur();
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (lockedRef.current) {
        unlockScroll();
        lockedRef.current = false;
      }
    };
  }, []);

  const handleExitComplete = () => {
    if (!open && lockedRef.current) {
      unlockScroll();
      lockedRef.current = false;
      // Возвращаем фокус, только если он никуда осмысленно не ушёл
      // (например, в только что открытую соседнюю шторку).
      if (document.activeElement === document.body) {
        const target = restoreFocusRef.current;
        if (target && document.contains(target)) target.focus();
      }
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence onExitComplete={handleExitComplete}>
      {open && (
        <>
          {/* Backdrop: блюр статичен (никогда не анимируем backdrop-filter),
              появляется/уходит только прозрачностью — композитор, не repaint. */}
          <m.div
            className={styles.backdrop}
            style={{ zIndex }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <m.div
            ref={sheetRef}
            className={`${styles.sheet} ${className ?? ""}`.trim()}
            style={{ zIndex: zIndex + 1 }}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            /* Спринг вместо tween: шторка «садится» с мягким
               торможением — тот же характер, что у пилюль (LersTech). */
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
          >
            {children}
          </m.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
