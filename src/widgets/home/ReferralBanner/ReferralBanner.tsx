import { Link } from "react-router-dom";
import styles from "./ReferralBanner.module.scss";

/**
 * Промобаннер реферальной программы на главной (под блоком баланса).
 * Вся поверхность кликабельна и ведёт на существующий сценарий /referrals.
 */
export default function ReferralBanner() {
  return (
    <Link
      to="/referrals"
      className={styles.banner}
      aria-label="Приглашай друзей и получай бонусы"
    >
      {/* Полупрозрачные формы фона */}
      <span className={styles.blobA} aria-hidden />
      <span className={styles.blobB} aria-hidden />

      <div className={styles.content}>
        <h2 className={styles.title}>Приглашай друзей и получай бонусы</h2>
        <p className={styles.subtitle}>
          За каждого приглашённого друга вы получите бонусы на баланс
        </p>
      </div>
    </Link>
  );
}
