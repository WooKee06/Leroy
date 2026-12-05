import { FiCheck, FiInfo } from "react-icons/fi";
import styles from "./StoreVerifiedSeal.module.scss";

interface Props {
  /** Size in px. Defaults to 18. */
  size?: number;
  className?: string;
  /** verified = blue check, info = yellow info (same wavy shape). */
  variant?: "verified" | "info";
  label?: string;
}

/**
 * Wavy verification seal. Visual-only by default; can be wrapped by an
 * interactive button (StoreStatusBadge).
 */
export default function StoreVerifiedSeal({
  size = 18,
  className,
  variant = "verified",
  label,
}: Props) {
  const aria = label ?? (variant === "verified" ? "Проверенный магазин" : "Статус магазина");
  const decorative = label === "";
  return (
    <span
      className={`${styles.seal} ${styles[variant]} ${className ?? ""}`.trim()}
      style={{ width: size, height: size }}
      aria-label={decorative ? undefined : aria}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
    >
      <svg className={styles.svg} viewBox="0 0 24 24" aria-hidden="true">
        <path
          className={styles.bg}
          d="M12 2C13.5 2 14.2 3.3 15.5 3.8C16.9 4.3 18.4 3.7 19.3 4.7C20.3 5.6 19.7 7.1 20.2 8.5C20.7 9.8 22 10.5 22 12C22 13.5 20.7 14.2 20.2 15.5C19.7 16.9 20.3 18.4 19.3 19.3C18.4 20.3 16.9 19.7 15.5 20.2C14.2 20.7 13.5 22 12 22C10.5 22 9.8 20.7 8.5 20.2C7.1 19.7 5.6 20.3 4.7 19.3C3.7 18.4 4.3 16.9 3.8 15.5C3.3 14.2 2 13.5 2 12C2 10.5 3.3 9.8 3.8 8.5C4.3 7.1 3.7 5.6 4.7 4.7C5.6 3.7 7.1 4.3 8.5 3.8C9.8 3.3 10.5 2 12 2Z"
        />
      </svg>
      <span className={styles.glyph}>
        {variant === "verified" ? (
          <FiCheck size={Math.max(8, Math.round(size * 0.42))} strokeWidth={2.6} />
        ) : (
          <FiInfo size={Math.max(8, Math.round(size * 0.44))} strokeWidth={2.3} />
        )}
      </span>
    </span>
  );
}
