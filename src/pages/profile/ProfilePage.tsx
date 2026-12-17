import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { observer } from "mobx-react-lite";
import {
  FiArrowDownRight,
  FiArrowUpRight,
  FiChevronRight,
  FiCreditCard,
  FiGift,
  FiHeart,
  FiMapPin,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiUsers,
} from "react-icons/fi";
import { accountStore } from "@shared/stores/accountStore";
import { REFERRAL_PROMO_UNTIL } from "@shared/lib/referralCode";
import { favoritesStore } from "@shared/stores/favoritesStore";
import { catalogStore } from "@shared/stores/catalogStore";
import {
  AWAITING_STATUSES,
  RECEIVED_STATUSES,
  SHIPPING_STATUSES,
  ordersStore,
} from "@shared/stores/ordersStore";
import PageContainer from "@shared/ui/PageContainer";
import Skeleton from "@shared/ui/Skeleton";
import { ProductRowSkeleton } from "@shared/ui/Skeletons";
import BalanceCard from "@widgets/home/BalanceCard/BalanceCard";
import ProductCard from "@widgets/product/ProductCard";
import styles from "./ProfilePage.module.scss";
import { addressStore } from "@/shared/stores/addressStore";

/** Месяцев в искровой линии. */
const SPARK_MONTHS = 6;

/** Геометрия мини-графика (SVG). */
const SPARK_W = 76;
const SPARK_H = 34;
const SPARK_PAD = 4;

/** Ключи последних N календарных месяцев («YYYY-MM»), текущий — последний. */
function lastMonthKeys(count: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

/**
 * Искровая линия только из реальных данных: сколько заказов, созданных
 * в каждый из последних месяцев, сейчас находится в статусах группы.
 * Никакой выдуманной динамики — при пустых данных линия просто тихая.
 */
function monthlyCounts(
  orders: { createdAt: string; status: string }[],
  keys: string[],
  statuses: string[] | null,
): number[] {
  return keys.map((key) =>
    orders.filter(
      (o) =>
        (!statuses || statuses.includes(o.status)) &&
        o.createdAt.slice(0, 7) === key,
    ).length,
  );
}

/** Счётчики → точки кривой: слева направо, нули лежат у основания. */
function sparkPoints(counts: number[]): Array<{ x: number; y: number }> {
  const max = Math.max(...counts, 1);
  return counts.map((c, i) => ({
    x: (i / (counts.length - 1)) * SPARK_W,
    y: SPARK_H - SPARK_PAD - (c / max) * (SPARK_H - SPARK_PAD * 2),
  }));
}

/** Плавная кривая через точки: Catmull-Rom → кубические Безье.
 *  Делитель 5 (вместо каноничного 6) — чуть пружинистее изгибы. */
function smoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 5;
    const c1y = p1.y + (p2.y - p0.y) / 5;
    const c2x = p2.x - (p3.x - p1.x) / 5;
    const c2y = p2.y - (p3.y - p1.y) / 5;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

const ProfilePage = observer(function ProfilePage() {
  const navigate = useNavigate();

  useEffect(() => {
    void favoritesStore.ensureLoaded();
    void catalogStore.load();
    void ordersStore.ensureLoaded();
  }, []);

  const favoriteItems = favoritesStore.products;
  const dataLoading =
    (ordersStore.loading && !ordersStore.loaded) ||
    (favoritesStore.loading && !favoritesStore.loaded) ||
    (catalogStore.loading && !catalogStore.loaded);

  const recommended = catalogStore.products.slice(0, 5);

  const bought = ordersStore.orders.reduce(
    (sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0),
    0,
  );
  const orderStats = [
    { value: ordersStore.orders.length, label: "Заказы" },
    { value: favoriteItems.length, label: "Избранное" },
    { value: bought, label: "Товаров" },
  ];

  const awaiting = ordersStore.awaitingCount;
  const shipping = ordersStore.shippingCount;
  const received = ordersStore.receivedCount;
  // Ключи месяцев пересчитываются дёшево — прямо в рендере.
  const monthKeys = lastMonthKeys(SPARK_MONTHS);
  const orderTiles = [
    {
      label: "Заказы",
      value: ordersStore.orders.length,
      accent: "#8e5cf7",
      statuses: null,
      tab: "all",
    },
    {
      label: "Ожидают",
      value: awaiting,
      accent: "#f5a623",
      statuses: AWAITING_STATUSES,
      tab: "awaiting",
    },
    {
      label: "В пути",
      value: shipping,
      accent: "#007aff",
      statuses: SHIPPING_STATUSES,
      tab: "shipping",
    },
    {
      label: "Получены",
      value: received,
      accent: "#34c759",
      statuses: RECEIVED_STATUSES,
      tab: "received",
    },
  ];

  const menuSections: {
    title: string;
    items?: {
      icon: React.ReactNode;
      iconBg: string;
      iconColor: string;
      label: string;
      desc?: React.ReactNode;
      path?: string;
    }[];
    promo?: {
      icon: React.ReactNode;
      label: string;
      desc: string;
      /** Срок акции — маленькая строка под описанием. */
      deadline?: string;
      path: string;
    };
  }[] = [
    {
      title: "Магазин",
      items: [
        ...(accountStore.role === "seller"
          ? [
              {
                icon: <FiShoppingBag size={20} />,
                iconBg: "var(--tint-blue)",
                iconColor: "#007aff",
                label: "Мой магазин",
                desc: "Управление товарами",
                path: "/my-store" as string,
              },
            ]
          : []),
        ...(accountStore.role === "admin"
          ? [
              {
                icon: <FiShield size={20} />,
                iconBg: "var(--tint-red)",
                iconColor: "#ff3b30",
                label: "Админка",
                desc: "Заказы и продавцы",
                path: "/admin/orders" as string,
              },
            ]
          : []),
      ],
    },
    {
      title: "Покупки",
      items: [
        {
          icon: <FiHeart size={20} />,
          iconBg: "var(--tint-red)",
          iconColor: "#ff3b30",
          label: "Избранное",
          desc: dataLoading ? (
            <Skeleton width={54} height={12} radius={4} />
          ) : (
            `${favoriteItems.length} товара`
          ),
          path: "/favorites",
        },
        {
          icon: <FiMapPin size={20} />,
          iconBg: "var(--tint-blue)",
          iconColor: "#007aff",
          label: "Адреса доставки",
          desc: `${addressStore.count} адреса`,
          path: "/addresses",
        },
      ],
    },
    {
      title: "Финансы",
      items: [
        {
          icon: <FiCreditCard size={20} />,
          iconBg: "var(--tint-orange)",
          iconColor: "#f5a623",
          label: "Баланс",
          desc: `${accountStore.balance.toLocaleString("ru-RU")} ₽`,
          path: "/balance",
        },
        {
          icon: <FiCreditCard size={20} />,
          iconBg: "var(--tint-green)",
          iconColor: "#34c759",
          label: "Способы оплаты",
          desc: "Карты и ЮMoney",
          path: "/payment-methods",
        },
        {
          icon: <FiGift size={20} />,
          iconBg: "var(--tint-purple)",
          iconColor: "#8e5cf7",
          label: "Мои подарки",
          desc: "Скоро",
          path: "/gifts",
        },
      ],
    },
    {
      title: "Друзья",
      promo: {
        icon: <FiUsers size={20} />,
        label: "Приглашай друзей",
        desc: "200 ₽ за первый заказ друга",
        deadline: `Акция до ${REFERRAL_PROMO_UNTIL}`,
        path: "/referrals",
      },
    },
    {
      title: "Прочее",
      items: [
        {
          icon: <FiSettings size={20} />,
          iconBg: "var(--tint-gray)",
          iconColor: "#8e8e93",
          label: "Настройки",
          path: "/settings",
        },
      ],
    },
  ].filter((section) => (section.items?.length ?? 0) > 0 || section.promo);

  return (
    <div className={`page-wrapper ${styles.page}`}>
      <PageContainer>
        <div className={styles.user}>
          <img
            className={styles.avatar}
            src={accountStore.avatar}
            alt={accountStore.displayName}
          />
          <div className={styles.identity}>
            <h1 className={styles.name}>{accountStore.displayName}</h1>
            {accountStore.username && (
              <span className={styles.username}>@{accountStore.username}</span>
            )}
            {!accountStore.username && (
              <span className={styles.role}>{accountStore.roleLabel}</span>
            )}
          </div>
        </div>

        <div className={styles.stats}>
          {orderStats.map((s) => (
            <div className={styles.stat} key={s.label}>
              {dataLoading ? (
                <Skeleton
                  width={32}
                  height={20}
                  radius={5}
                  className={styles.statSkeleton}
                />
              ) : (
                <div className={styles.statValue}>{s.value}</div>
              )}
              <div className={styles.statLabel}>{s.label}</div>
            </div>
          ))}
        </div>

        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Мои заказы</h2>
          <button className={styles.seeAll} onClick={() => navigate("/orders")}>
            Все <FiChevronRight size={16} />
          </button>
        </div>

        <div className={styles.orderRow}>
          {orderTiles.map((t) => {
            const spark = monthlyCounts(
              ordersStore.orders,
              monthKeys,
              t.statuses,
            );
            const pts = sparkPoints(spark);
            const line = smoothPath(pts);
            const last = pts[pts.length - 1];
            const area = `${line} L ${SPARK_W} ${SPARK_H} L 0 ${SPARK_H} Z`;
            const gradId = `og-spark-${t.tab}`;

            // Тренд — только из реальных данных: текущий месяц против
            // предыдущего. Нет базы для сравнения — не показываем ничего.
            const cur = spark[spark.length - 1];
            const prev = spark[spark.length - 2] ?? 0;
            const trendPct =
              prev > 0 && cur !== prev
                ? Math.round(((cur - prev) / prev) * 100)
                : null;

            return (
              <button
                key={t.label}
                className={styles.orderTile}
                style={{ "--tile-accent": t.accent } as React.CSSProperties}
                onClick={() => navigate(`/orders?tab=${t.tab}`)}
              >
                {dataLoading ? (
                  <Skeleton width={44} height={24} radius={6} />
                ) : (
                  <span className={styles.orderValue}>{t.value}</span>
                )}
                <span className={styles.orderLabel}>
                  <span className={styles.orderDot} aria-hidden />
                  {t.label}
                </span>
                {/* Низ карточки: слева честный тренд (если есть база),
                    справа плавная искровая. Высота зарезервирована —
                    без прыжков при загрузке. */}
                <span className={styles.orderFooter}>
                  {!dataLoading && trendPct !== null && (
                    <span
                      className={`${styles.orderTrend} ${
                        trendPct > 0 ? styles.trendUp : styles.trendDown
                      }`}
                    >
                      {trendPct > 0 ? (
                        <FiArrowUpRight size={12} />
                      ) : (
                        <FiArrowDownRight size={12} />
                      )}
                      {trendPct > 0 ? "+" : "−"}
                      {Math.abs(trendPct)}%
                    </span>
                  )}
                  {!dataLoading && (
                    <svg
                      className={styles.orderSpark}
                      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
                      width={SPARK_W}
                      height={SPARK_H}
                      aria-hidden="true"
                      focusable="false"
                    >
                      <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={t.accent} stopOpacity="0.24" />
                          <stop offset="100%" stopColor={t.accent} stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d={area}
                        className={styles.sparkArea}
                        fill={`url(#${gradId})`}
                      />
                      <path
                        d={line}
                        className={styles.sparkLine}
                        pathLength={1}
                        fill="none"
                        stroke={t.accent}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* «Дышащая» точка актуального месяца — живой конец линии. */}
                      <circle
                        className={styles.sparkPulse}
                        cx={last.x}
                        cy={last.y}
                        r="3"
                        fill={t.accent}
                      />
                      <circle cx={last.x} cy={last.y} r="3" fill={t.accent} />
                    </svg>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className={styles.balanceWrap}>
          <BalanceCard />
        </div>

        <div className={styles.menu}>
          {menuSections.map((section, i) => (
            <div
              key={section.title}
              className={styles.menuSection}
              style={{ animationDelay: `${0.04 * i}s` }}
            >
              <h3 className={styles.menuSectionTitle}>{section.title}</h3>
              {section.promo ? (
                <button
                  type="button"
                  className={styles.promoCard}
                  onClick={() => navigate(section.promo!.path)}
                >
                  <span className={styles.promoGlow} aria-hidden />
                  <span className={styles.promoIcon}>
                    {section.promo.icon}
                  </span>
                  <span className={styles.promoText}>
                    <span className={styles.promoLabel}>
                      {section.promo.label}
                    </span>
                    <span className={styles.promoDesc}>
                      {section.promo.desc}
                    </span>
                    {section.promo.deadline && (
                      <span className={styles.promoDeadline}>
                        {section.promo.deadline}
                      </span>
                    )}
                  </span>
                  <FiChevronRight
                    size={18}
                    className={styles.menuChevron}
                    color="rgba(255, 255, 255, 0.9)"
                  />
                </button>
              ) : (
                <div className={styles.menuCard}>
                  {section.items?.map((m) => (
                    <button
                      key={m.label}
                      className={styles.menuItem}
                      onClick={() => m.path && navigate(m.path)}
                    >
                      <span
                        className={styles.menuIcon}
                        style={{ background: m.iconBg, color: m.iconColor }}
                      >
                        {m.icon}
                      </span>
                      <span className={styles.menuText}>
                        <span className={styles.menuLabel}>{m.label}</span>
                        {m.desc && <span className={styles.menuDesc}>{m.desc}</span>}
                      </span>
                      <FiChevronRight
                        size={18}
                        className={styles.menuChevron}
                        color="#C7C7CC"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {recommended.length > 0 ? (
          <div className={styles.recs}>
            <h2 className={styles.sectionTitle}>Вам может понравиться</h2>
            <div className={styles.recsRow}>
              {recommended.map((product) => (
                <div key={product.id} className={styles.recCard}>
                  <ProductCard product={product} variant="small" />
                </div>
              ))}
            </div>
          </div>
        ) : dataLoading ? (
          <div className={styles.recs}>
            <h2 className={styles.sectionTitle}>Вам может понравиться</h2>
            <ProductRowSkeleton count={4} />
          </div>
        ) : null}
      </PageContainer>
    </div>
  );
});

export default ProfilePage;
