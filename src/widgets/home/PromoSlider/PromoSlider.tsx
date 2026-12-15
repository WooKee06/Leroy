import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";
import { observer } from "mobx-react-lite";
import { FiActivity, FiGrid } from "react-icons/fi";
import { catalogStore } from "@shared/stores/catalogStore";
import StoreVerifiedSeal from "@shared/ui/store/StoreVerifiedSeal";
import styles from "./PromoSlider.module.scss";
import "swiper/css";
import "swiper/css/pagination";

const slideImages = [
  "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&h=600&fit=crop",
  "https://images.unsplash.com/photo-1541643600914-78b084683601?w=800&h=600&fit=crop",
  "https://images.unsplash.com/photo-1556906781-9a412961c28c?w=800&h=600&fit=crop",
];

const slideBadges = ["-15%", "-20%", "-40%"];

function PromoSlider() {
  const navigate = useNavigate();
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    void catalogStore.load();
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const slides = useMemo(
    () => catalogStore.stores.slice(0, 3),
    [catalogStore.stores],
  );

  return (
    <div className={styles.wrap}>
      <Swiper
        slidesPerView={1.04}
        spaceBetween={12}
        loop
        grabCursor
        modules={[Autoplay, Pagination]}
        autoplay={
          reducedMotion
            ? false
            : {
                delay: 4500,
                disableOnInteraction: false,
                pauseOnMouseEnter: true,
              }
        }
        speed={reducedMotion ? 0 : 300}
        pagination={{ clickable: true }}
        className={styles.deck}
      >
        {slides.map((store, i) => {
          return (
            <SwiperSlide key={store.id} className={styles.slide}>
              <div
                className={styles.card}
                onClick={() => navigate(`/store/${store.id}`)}
                style={{
                  backgroundImage: `url(${store.avatar || slideImages[i % slideImages.length]})`,
                }}
                role="button"
                tabIndex={0}
              >
                <span className={styles.overlayRow}>
                  <button
                    className={styles.overlayValue}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={slideBadges[i % slideBadges.length]}
                  >
                    {slideBadges[i % slideBadges.length]}
                  </button>
                </span>

                <div className={styles.info}>
                  <div className={styles.nameRow}>
                    <span className={styles.name}>{store.name}</span>
                    {store.verified && <StoreVerifiedSeal size={18} className={styles.check} />}
                  </div>
                  <p className={styles.description}>
                    {store.description.length >= 75
                      ? `${store.description.slice(0, 75)}...`
                      : store.description}
                  </p>
                </div>

                <div className={styles.buttons}>
                  <span className={styles.btnLight}>
                    <FiActivity size={16} />
                    Активность
                  </span>
                  <span className={styles.btnDark}>
                    <FiGrid size={16} />
                    Коллекция
                  </span>
                </div>
              </div>
            </SwiperSlide>
          );
        })}
      </Swiper>
    </div>
  );
}

export default observer(PromoSlider);
