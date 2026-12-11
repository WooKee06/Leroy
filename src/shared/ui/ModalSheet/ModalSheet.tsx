import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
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

  useEffect(() => {
    if (open && !lockedRef.current) {
      lockScroll();
      lockedRef.current = true;
    }
    if (!open && lockedRef.current) {
      // Unlock is handled by onExitComplete; keep locked during exit animation.
    }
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
    if (lockedRef.current) {
      unlockScroll();
      lockedRef.current = false;
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence onExitComplete={handleExitComplete}>
      {open && (
        <>
          <motion.div
            className={styles.backdrop}
            style={{ zIndex }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            className={`${styles.sheet} ${className ?? ""}`.trim()}
            style={{ zIndex: zIndex + 1 }}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "tween", duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
          >
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
