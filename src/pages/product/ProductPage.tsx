import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperClass } from "swiper";
import { Pagination } from "swiper/modules";
import {
  FiChevronLeft,
  FiChevronRight,
} from "react-icons/fi";
import { observer } from "mobx-react-lite";
import type { Product, Review } from "@shared/api/models";
import { mapProduct, mapReview } from "@shared/api/models";
import { leroyApi } from "@shared/api/leroyApi";
import { trackProductView } from "@shared/lib/analytics";
import { buildImageVariants } from "@shared/lib/imageVariants";
import { productBarStore } from "@shared/stores/productBarStore";
import ReportProductButton from "@features/complaints/ReportProductButton";
import PageContainer from "@shared/ui/PageContainer";
import { ProductPageSkeleton } from "@shared/ui/Skeletons";
import { accountStore } from "@shared/stores/accountStore";
import styles from "./ProductPage.module.scss";
import "swiper/css";
import "swiper/css/pagination";

interface ProductCacheEntry {
  product?: Product;
  reviews?: Review[];
}

/**
 * Кэш последних открытых товаров. Без него каждый возврат на страницу товара
 * показывал скелетон и заново ждал ответ сервера (~1 c на Render). Теперь
 * карточка рисуется мгновенно из памяти и тихо обновляется в фоне.
 */
const productCache = new Map<string, ProductCacheEntry>();
const PRODUCT_CACHE_LIMIT = 20;

function writeProductCache(id: string, patch: ProductCacheEntry) {
  const next = { ...productCache.get(id), ...patch };
  // Переставляем запись в конец, чтобы вытеснялись самые старые.
  productCache.delete(id);
  productCache.set(id, next);

  if (productCache.size > PRODUCT_CACHE_LIMIT) {
    const oldest = productCache.keys().next().value;
    if (oldest) productCache.delete(oldest);
  }
}

function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const initialCache = id ? productCache.get(id) : undefined;
  const [product, setProduct] = useState<Product | undefined>(
    initialCache?.product,
  );
  const [reviews, setReviews] = useState<Review[]>(
    initialCache?.reviews ?? [],
  );
  const [notFound, setNotFound] = useState(false);
  const [restockSubscribed, setRestockSubscribed] = useState(false);
  const [restockLoading, setRestockLoading] = useState(false);

  const [selectedSize, setSelectedSize] = useState<string | undefined>(undefined);
  const [colorName, setColorName] = useState<string | undefined>(undefined);
  const selectedColor = colorName ?? product?.colors?.[0]?.name;
  /**
   * Если у выбранного цвета есть своя картинка — ставим её первым слайдом
   * галереи: покупатель сразу видит, как выглядит товар в этом цвете.
   */
  const selectedColorImage = product?.colors?.find(
    (c) => c.name === selectedColor,
  )?.image;
  const galleryImages =
    selectedColorImage && product
      ? [
          selectedColorImage,
          ...product.images.filter((src) => src !== selectedColorImage),
        ]
      : (product?.images ?? []);
  const [activeTab, setActiveTab] = useState<"about" | "specs">("about");
  const swiperRef = useRef<SwiperClass | null>(null);

  useEffect(() => {
    if (!id) {
      setNotFound(true);
      return;
    }
    let alive = true;
    const cached = productCache.get(id);

    if (cached?.product) {
      setProduct(cached.product);
    } else {
      setProduct(undefined);
    }
    setReviews(cached?.reviews ?? []);
    setNotFound(false);

    leroyApi
      .product(id)
      .then((dto) => {
        if (!alive) return;
        const mapped = mapProduct(dto);
        writeProductCache(id, { product: mapped });
        setProduct(mapped);
        trackProductView(mapped.id);
      })
      .catch(() => {
        // Если данные уже были в кэше, оставляем их на экране.
        if (alive && !cached?.product) setNotFound(true);
      });

    leroyApi
      .reviews(id)
      .then((res) => {
        if (!alive) return;
        const mapped = res.items.map(mapReview);
        writeProductCache(id, { reviews: mapped });
        setReviews(mapped);
      })
      .catch(() => {
        if (alive && !cached?.reviews) setReviews([]);
      });

    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (product) {
      const size =
        selectedSize ??
        product.sizes?.find((s) => s.available)?.name ??
        product.sizes?.[0]?.name;
      productBarStore.set(product, 1, size, selectedColor);
    }
  }, [product?.id, selectedSize, selectedColor]); // eslint-disable-line

  if (notFound) {
    return (
      <div
        className="page-wrapper"
        style={{ padding: 40, textAlign: "center" }}
      >
        <p>Товар не найден</p>
        <button onClick={() => navigate(-1)}>Назад</button>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="page-wrapper">
        <PageContainer>
          <ProductPageSkeleton />
        </PageContainer>
      </div>
    );
  }

  const prevImage = () => swiperRef.current?.slidePrev();
  const nextImage = () => swiperRef.current?.slideNext();

  const filledStars = Math.round(product.rating);

  return (
    <div className="page-wrapper">
      <PageContainer>
        <div className={styles.gallery}>
          <Swiper
            grabCursor
            slidesPerView={1}
            modules={[Pagination]}
            pagination={{ clickable: true }}
            className={styles.gallerySwiper}
            onSwiper={(sw) => {
              swiperRef.current = sw;
            }}
          >
            {galleryImages.map((src, i) => {
              const variants = buildImageVariants(src, [474, 736, 1200]);
              return (
                <SwiperSlide key={i}>
                  <img
                    className={styles.image}
                    src={variants?.src ?? src}
                    srcSet={variants?.srcSet}
                    sizes="(max-width: 767px) calc(100vw - 20px), (max-width: 1199px) calc(100vw - 48px), 1136px"
                    alt={product.name}
                    loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : undefined}
                    decoding="async"
                  />
                </SwiperSlide>
              );
            })}
          </Swiper>

          {galleryImages.length > 1 && (
            <>
              <button
                className={`${styles.arrow} ${styles.arrowLeft}`}
                onClick={prevImage}
                aria-label="Предыдущее фото"
              >
                <FiChevronLeft size={18} />
              </button>
              <button
                className={`${styles.arrow} ${styles.arrowRight}`}
                onClick={nextImage}
                aria-label="Следующее фото"
              >
                <FiChevronRight size={18} />
              </button>
            </>
          )}
        </div>

        <div className={styles.content}>
          <h2 className={styles.title}>{product.name}</h2>

          {/* Бейджи: на изготовление / нет в наличии */}
          {product.isMadeToOrder && (
            <div className={styles.madeToOrderBadge}>
              <span className={styles.madeToOrderBadgeIcon}>⏱</span>
              Изготавливается на заказ
              {product.productionDays ? ` · ${product.productionDays} дн.` : ""}
            </div>
          )}
          {!product.isMadeToOrder && product.stock === 0 && (
            <div className={styles.outOfStockNotice}>
              <span>Нет в наличии</span>
              {!restockSubscribed ? (
                <button
                  type="button"
                  className={styles.notifyBtn}
                  disabled={restockLoading || !accountStore.isAuthenticated}
                  onClick={async () => {
                    setRestockLoading(true);
                    try {
                      await leroyApi.subscribeRestock(product.id);
                      setRestockSubscribed(true);
                    } catch {
                      // Тихо: подписка не должна ломать страницу товара.
                    } finally {
                      setRestockLoading(false);
                    }
                  }}
                >
                  {restockLoading ? "Подписка…" : "Сообщить о наличии"}
                </button>
              ) : (
                <span className={styles.notifyDone}>
                  ✓ Сообщим вам о поступлении
                </span>
              )}
            </div>
          )}

          <div className={styles.ratingRow}>
            <span className={styles.stars}>
              {[1, 2, 3, 4, 5].map((i) => (
                <span
                  key={i}
                  className={i <= filledStars ? styles.filledStar : styles.emptyStar}
                >
                  ★
                </span>
              ))}
            </span>
            <span className={styles.ratingValue}>({product.rating.toFixed(1)})</span>
            <span className={styles.ratingBased}>
              Based on {product.reviewCount} reviews
            </span>
          </div>

          <button
            className={styles.seller}
            onClick={() => navigate(`/store/${product.seller.id}`)}
          >
            <img
              className={styles.sellerAvatar}
              src={product.seller.avatar}
              alt={product.seller.name}
            />
            <span className={styles.sellerInfo}>
              <span className={styles.sellerLabel}>Продавец</span>
              <span className={styles.sellerName}>{product.seller.name}</span>
            </span>
            <FiChevronRight size={18} className={styles.sellerChevron} />
          </button>

          <ReportProductButton productId={product.id} />

          {product.colors && (
            <div className={styles.colors}>
              <div className={styles.colorsMeta}>
                <span className={styles.colorsLabel}>Цвет</span>
                <span className={styles.colorsValue}>{selectedColor}</span>
              </div>
              <div className={styles.colorsList}>
                {product.colors.map((color) => {
                  const active = selectedColor === color.name;
                  return (
                    <button
                      key={color.name}
                      aria-label={color.name}
                      aria-pressed={active}
                      title={color.name}
                      className={active ? styles.colorActive : styles.colorBtn}
                      style={{ background: color.hex }}
                      onClick={() => setColorName(color.name)}
                    >
                      {color.image && (
                        <img src={color.image} alt={color.name} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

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
                          ? styles.sizeBtn
                          : styles.sizeUnavailable
                    }
                    onClick={() => size.available && setSelectedSize(size.name)}
                    disabled={!size.available}
                    title={size.available ? undefined : "Нет в наличии"}
                    aria-disabled={!size.available}
                  >
                    {size.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className={styles.tabs} role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === "about"}
              className={activeTab === "about" ? styles.tabActive : styles.tab}
              onClick={() => setActiveTab("about")}
              type="button"
            >
              О товаре
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "specs"}
              className={activeTab === "specs" ? styles.tabActive : styles.tab}
              onClick={() => setActiveTab("specs")}
              type="button"
            >
              Характеристики
            </button>
            <span
              className={styles.activeLine}
              style={{ transform: `translateX(${activeTab === "about" ? 0 : 100}%)` }}
            />
          </div>

          <div className={styles.tabBody}>
            <div key={activeTab} className={styles.tabBodyInner}>
              {activeTab === "about" ? (
                <div className={styles.aboutBlock}>
                  <p className={styles.detailsText}>{product.description}</p>
                  <div className={styles.reviewsSection}>
                    <h3 className={styles.reviewsSectionTitle}>
                      Отзывы ({reviews.length})
                    </h3>
                    <Reviews reviews={reviews} />
                  </div>
                </div>
              ) : (
                <Specs product={product} color={selectedColor} size={selectedSize} />
              )}
            </div>
          </div>
        </div>
      </PageContainer>

    </div>
  );
}

/**
 * Характеристики товара — только реальные данные: то, что заполнил
 * продавец (product.attributes), плюс выбранные цвет/размер и служебные
 * строки. Никаких захардкоженных «Материал: Нержавеющая сталь».
 */
function buildSpecs(
  product: Product,
  color?: string,
  size?: string,
): [string, string][] {
  const options: [string, string][] = [];
  if (color) options.push(["Цвет", color]);
  if (size) options.push(["Размер", size]);
  const attributes = (product.attributes ?? [])
    .filter((a) => a.name?.trim())
    .map((a) => [a.name, a.value?.trim() || "—"] as [string, string]);
  return [
    ...options,
    ...attributes,
    ["Продавец", product.seller.name],
    ["Реализация", "В наличии"],
    ["Возврат", "14 дней"],
  ];
}

function Specs({
  product,
  color,
  size,
}: {
  product: Product;
  color?: string;
  size?: string;
}) {
  const specs = buildSpecs(product, color, size);
  return (
    <div className={styles.specsList}>
      {specs.map(([label, value]) => (
        <div key={label} className={styles.specRow}>
          <span className={styles.specLabel}>{label}</span>
          <span className={styles.specValue}>{value}</span>
        </div>
      ))}
    </div>
  );
}

function Reviews({ reviews }: { reviews: Review[] }) {
  const average =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  return (
    <div className={styles.reviewsBlock}>
      {reviews.length > 0 && (
        <div className={styles.reviewsSummary}>
          <span className={styles.reviewsScore}>{average.toFixed(1)}</span>
          <span className={styles.reviewsMeta}>
            {average.toFixed(1)} из 5 · {reviews.length} отзывов
          </span>
        </div>
      )}

      {reviews.length === 0 ? (
        <p className={styles.detailsText}>Отзывов пока нет</p>
      ) : (
        <div className={styles.reviewsList}>
          {reviews.map((r) => (
            <div key={r.id} className={styles.reviewCard}>
              <div className={styles.reviewHead}>
                <span className={styles.reviewAuthor}>{r.author}</span>
                <span className={styles.reviewDate}>{r.date}</span>
              </div>
              <div className={styles.reviewStars}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <span
                    key={s}
                    className={s <= r.rating ? styles.filledStar : styles.emptyStar}
                  >
                    ★
                  </span>
                ))}
              </div>
              <p className={styles.reviewText}>{r.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default observer(ProductPage);