import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { FiCheck, FiArrowRight } from "react-icons/fi";
import { observer } from "mobx-react-lite";
import type { Product } from "@shared/api/models";
import { quickViewStore } from "@shared/stores/quickViewStore";
import { cartStore } from "@shared/stores/cartStore";
import { favoritesStore } from "@shared/stores/favoritesStore";
import FavoriteButton from "@shared/ui/FavoriteButton";
import ModalSheet from "@shared/ui/ModalSheet/ModalSheet";
import { buildImageVariants } from "@shared/lib/imageVariants";
import styles from "./ProductQuickView.module.scss";

function QuickViewGallery({ product }: { product: Product }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const handleScroll = () => {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const track = trackRef.current;
      if (!track) return;
      const next = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
      setIndex((prev) => (prev === next ? prev : next));
    });
  };

  const goTo = (next: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({
      left: next * track.clientWidth,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className={styles.galleryWrap}>
      <div ref={trackRef} className={styles.gallery} onScroll={handleScroll}>
        {product.images.map((src, i) => {
          const variants = buildImageVariants(src, [736, 1200]);
          return (
            <div className={styles.gallerySlide} key={i}>
              <img
                className={styles.image}
                src={variants?.src ?? src}
                srcSet={variants?.srcSet}
                sizes="(max-width: 767px) 100vw, 480px"
                alt={`${product.name} — фото ${i + 1}`}
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
              />
            </div>
          );
        })}
      </div>

      {product.images.length > 1 && (
        <div className={styles.dots}>
          {product.images.map((_, i) => (
            <button
              key={i}
              type="button"
              className={i === index ? styles.dotActive : styles.dot}
              onClick={() => goTo(i)}
              aria-label={`Фото ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProductQuickView() {
  const product = quickViewStore.product;
  const location = useLocation();

  useEffect(() => {
    quickViewStore.close();
  }, [location.pathname]);

  const close = () => quickViewStore.close();

  return (
    <ModalSheet
      open={!!product}
      onClose={close}
      ariaLabel={product ? `${product.name} — предпросмотр` : "Предпросмотр товара"}
      className={styles.sheet}
      zIndex={100}
    >
      {product && (
        <>
          <div className={styles.handle} />
          <button className={styles.close} onClick={close} aria-label="Закрыть">
            Закрыть
          </button>
          <QuickViewBody key={product.id} product={product} onClose={close} />
        </>
      )}
    </ModalSheet>
  );
}

const QuickViewBody = observer(function QuickViewBody({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [selectedSize, setSelectedSize] = useState<string | undefined>(
    undefined,
  );

  const hasSizes = !!product.sizes && product.sizes.length > 0;
  const sizeChosen = !hasSizes || !!selectedSize;

  const selectedColor = product.colors?.[0]?.name ?? undefined;
  const isFav = favoritesStore.isFavorite(product.id);
  const inCart = cartStore.items.some(
    (i) =>
      i.product.id === product.id &&
      i.selectedSize === selectedSize &&
      i.selectedColor === selectedColor,
  );
  const filledStars = Math.round(product.rating);

  const handleAdd = () => {
    if (!sizeChosen) return;
    if (inCart) {
      cartStore.removeItem(product.id, selectedSize, selectedColor);
    } else {
      cartStore.addItem(product, selectedSize, selectedColor);
    }
  };

  const gotoPage = () => {
    onClose();
    navigate(`/product/${product.id}`);
  };

  return (
    <>
      <div className={styles.scroller}>
        <div className={styles.imageWrap}>
          <QuickViewGallery product={product} />
          <div className={styles.favorite}>
            <FavoriteButton
              isActive={isFav}
              onToggle={() => void favoritesStore.toggle(product.id, product)}
              size={20}
            />
          </div>
        </div>

        <div className={styles.info}>
          <h3 className={styles.name}>{product.name}</h3>
          <div className={styles.ratingRow}>
            <span className={styles.stars}>
              {[1, 2, 3, 4, 5].map((i) => (
                <span
                  key={i}
                  className={i <= filledStars ? styles.starOn : styles.starOff}
                >
                  ★
                </span>
              ))}
            </span>
            <span className={styles.ratingValue}>
              ({product.rating.toFixed(1)})
            </span>
            <span className={styles.ratingBased}>
              Based on {product.reviewCount} reviews
            </span>
          </div>

          {product.sizes && (
            <div className={styles.sizes}>
              {product.sizes.map((size) => {
                const active = selectedSize === size.name;
                return (
                  <button
                    key={size.name}
                    className={
                      active
                        ? styles.sizeActive
                        : size.available
                          ? styles.size
                          : styles.sizeUnavailable
                    }
                    onClick={() => size.available && setSelectedSize(size.name)}
                    disabled={!size.available}
                    title={size.available ? undefined : "Нет в наличии"}
                  >
                    {size.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className={styles.footer}>
        <div className={styles.footerRow}>
          {sizeChosen && (
            <span className={styles.price}>
              {product.price.toLocaleString("ru-RU")} ₽
            </span>
          )}
          <button
            className={`${styles.addBtn} ${inCart ? styles.addBtnInCart : ""}`}
            onClick={handleAdd}
            disabled={!sizeChosen}
          >
            <span key={inCart ? "added" : "add"} className={styles.addLabel}>
              {inCart ? (
                <>
                  <FiCheck size={18} /> Добавлено
                </>
              ) : (
                "В корзину"
              )}
            </span>
          </button>
          <button
            className={styles.arrowBtn}
            onClick={gotoPage}
            aria-label="Открыть товар"
          >
            <FiArrowRight size={20} />
          </button>
        </div>
      </div>
    </>
  );
});

export default observer(ProductQuickView);
