import { useState } from "react";
import { Link } from "react-router-dom";
import Skeleton from "@shared/ui/Skeleton";
import bannerImg from "./banner.png";
import styles from "./ReferralBanner.module.scss";

type ImgState = "loading" | "ok" | "error";

/**
 * Промобаннер реферальной программы на главной (под блоком баланса).
 * Просто картинка-дизайн; вся поверхность — ссылка на /referrals.
 * Пока картинка не загрузилась (или не смогла) — на её месте скелетон:
 * место зарезервировано через aspect-ratio, макет не прыгает.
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
        /* Не загрузилась — на её месте скелетон, и всё. */
        <Skeleton className={styles.imgSkeleton} />
      ) : (
        <>
          {imgState === "loading" && (
            <Skeleton className={styles.imgSkeleton} />
          )}
          <img
            loading="lazy"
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
