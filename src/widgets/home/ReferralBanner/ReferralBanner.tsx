import { Link } from "react-router-dom";
import envelopeImg from "./envelope.png";
import styles from "./ReferralBanner.module.scss";

/**
 * Промобаннер реферальной программы на главной (под блоком баланса).
 * Вся поверхность кликабельна и ведёт на существующий сценарий /referrals.
 *
 * Мобильная версия (≤480px) — диагональная композиция из TARGET DESIGN:
 * крупный конверт в нижнем левом углу, второй — в верхнем правом,
 * текст отдельным слоем поверх (z-index), 75-80%+ каждого конверта видно.
 * Десктоп — чистая типографика (согласованный вариант), конверты скрыты.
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

      {/* Конверты-приглашения: независимые декоративные слои,
          клику не мешают (pointer-events: none), на десктопе скрыты */}
      <img
        src={envelopeImg}
        alt=""
        className={styles.envLeft}
        aria-hidden
        loading="lazy"
      />
      <img
        src={envelopeImg}
        alt=""
        className={styles.envRight}
        aria-hidden
        loading="lazy"
      />

      {/* Центральный текстовый слой — над конвертами.
          <br class=br> бьёт строки на сбалансированные пары; пробелы
          вокруг сохранены — на десктопе перенос скрыт и текст цельный. */}
      <div className={styles.content}>
        <h2 className={styles.title}>
          Приглашай друзей <br className={styles.br} /> и получай бонусы
        </h2>
        <p className={styles.subtitle}>
          За каждого приглашённого друга <br className={styles.br} /> вы
          получите бонусы на баланс
        </p>
      </div>
    </Link>
  );
}
