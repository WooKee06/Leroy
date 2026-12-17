import { useState } from "react";
import { Link } from "react-router-dom";
import Skeleton from "@shared/ui/Skeleton";
import bannerImg from "./banner.jpg";
import styles from "./ReferralBanner.module.scss";

type ImgState = "loading" | "ok" | "error";

/**
 * Промобаннер реферальной программы на главной (под блоком баланса).
 * Вся поверхность — ссылка на существующий сценарий /referrals.
 *
 * Баннер — готовый дизайн-ассет (JPG). Пока картинка грузится, её место
 * занимает скелетон; если загрузка сорвалась — показываем текстовую
 * версию на градиенте, чтобы блок никогда не оставался пустым или сломанным.
 */
export default function ReferralBanner() {
  const [imgState, setImgState] = useState<ImgState>("loading");

  return (
    <Link
      to="/referrals"
      className={styles.banner}
      aria-label="Приглашай друзей и получай бонусы"
    >
      {imgState === "error" ? (
        /* Фолбэк: картинка не загрузилась — текстовая версия баннера */
        <div className={styles.content}>
          <h2 className={styles.title}>Приглашай друзей и получай бонусы</h2>
          <p className={styles.subtitle}>
            За каждого приглашённого друга вы получите бонусы на баланс
          </p>
        </div>
      ) : (
        <>
          {imgState === "loading" && (
            <Skeleton className={styles.imgSkeleton} />
          )}
          <img
            src={bannerImg}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={styles.img}
            onLoad={() => setImgState("ok")}
            onError={() => setImgState("error")}
          />
        </>
      )}
    </Link>
  );
}
