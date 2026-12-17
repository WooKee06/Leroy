import { useNavigate } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import { REFERRAL_PROMO_UNTIL } from "@shared/lib/referralCode";
import { EnvelopeSvg } from "@shared/ui/ReferralArt";
import styles from "./ReferralBanner.module.scss";

/**
 * Промобаннер реферальной программы на главной (под блоком баланса).
 * Обе точки входа — здесь и в профиле — ведут на один и тот же
 * существующий сценарий: страница /referrals.
 */
export default function ReferralBanner() {
  const navigate = useNavigate();

  return (
    <section className={styles.banner} aria-label="Реферальная программа">
      {/* Полупрозрачные формы фона */}
      <span className={styles.blobA} aria-hidden />
      <span className={styles.blobB} aria-hidden />

      {/* Конверты-приглашения по бокам, частично за границей */}
      <span className={styles.envLeft} aria-hidden>
        <EnvelopeSvg />
      </span>
      <span className={styles.envRight} aria-hidden>
        <EnvelopeSvg />
      </span>

      <div className={styles.content}>
        <h2 className={styles.title}>Приглашай друзей и получай бонусы</h2>
        <p className={styles.subtitle}>
          За каждого приглашённого друга вы получите бонусы на баланс
        </p>
        <button
          type="button"
          className={styles.cta}
          onClick={() => navigate("/referrals")}
        >
          Пригласить друга
          <FiArrowRight size={15} />
        </button>
        <span className={styles.deadline}>
          Акция до {REFERRAL_PROMO_UNTIL}
        </span>
      </div>
    </section>
  );
}
