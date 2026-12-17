import { Link } from "react-router-dom";
import { REFERRAL_PROMO_UNTIL } from "@shared/lib/referralCode";
import envelopeImg from "./envelope.png";
import styles from "./ReferralBanner.module.scss";

/**
 * Промобаннер реферальной программы на главной (под блоком баланса).
 * Вся поверхность кликабельна и ведёт на существующий сценарий /referrals.
 * Конверты — предоставленный графический ассет (глянцевый PNG).
 */
export default function ReferralBanner() {
  return (
    <Link
      to="/referrals"
      className={styles.banner}
      aria-label="Приглашай друзей и получай бонусы — акция до 10 января"
    >
      {/* Полупрозрачные формы фона */}
      <span className={styles.blobA} aria-hidden />
      <span className={styles.blobB} aria-hidden />

      {/* Конверты-приглашения по сторонам, частично за границей */}
      <img src={envelopeImg} alt="" className={styles.envLeft} aria-hidden />
      <img src={envelopeImg} alt="" className={styles.envRight} aria-hidden />

      <div className={styles.content}>
        <h2 className={styles.title}>Приглашай друзей и получай бонусы</h2>
        <p className={styles.subtitle}>
          За каждого приглашённого друга вы получите бонусы на баланс
        </p>
        <span className={styles.deadline}>
          Акция до {REFERRAL_PROMO_UNTIL}
        </span>
      </div>
    </Link>
  );
}
