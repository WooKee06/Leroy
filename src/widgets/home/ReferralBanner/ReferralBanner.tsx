import { Link } from "react-router-dom";
import envelopeImg from "./envelope.png";
import styles from "./ReferralBanner.module.scss";

/**
 * Промобаннер реферальной программы на главной (под блоком баланса).
 * Вся поверхность кликабельна и ведёт на существующий сценарий /referrals.
 * Конверты — предоставленный графический ассет (глянцевый PNG),
 * крупные, «влетающие» из углов и аккуратно обрезанные скруглениями.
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

      {/* Конверты-приглашения из углов, частично за границей */}
      <img src={envelopeImg} alt="" className={styles.envLeft} aria-hidden />
      <img src={envelopeImg} alt="" className={styles.envRight} aria-hidden />

      <div className={styles.content}>
        <h2 className={styles.title}>Приглашай друзей и получай бонусы</h2>
        <p className={styles.subtitle}>
          За каждого приглашённого друга вы получите бонусы на баланс
        </p>
      </div>
    </Link>
  );
}
