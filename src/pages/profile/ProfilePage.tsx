import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { observer } from "mobx-react-lite";
import {
  FiCheck,
  FiChevronRight,
  FiClock,
  FiCreditCard,
  FiGift,
  FiHeart,
  FiMapPin,
  FiPackage,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiTruck,
  FiUsers,
} from "react-icons/fi";
import { accountStore } from "@shared/stores/accountStore";
import { favoritesStore } from "@shared/stores/favoritesStore";
import { catalogStore } from "@shared/stores/catalogStore";
import { ordersStore } from "@shared/stores/ordersStore";
import PageContainer from "@shared/ui/PageContainer";
import Skeleton from "@shared/ui/Skeleton";
import { ProductRowSkeleton } from "@shared/ui/Skeletons";
import BalanceCard from "@widgets/home/BalanceCard/BalanceCard";
import ProductCard from "@widgets/product/ProductCard";
import styles from "./ProfilePage.module.scss";
import { addressStore } from "@/shared/stores/addressStore";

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
  const orderTiles = [
    {
      icon: <FiPackage size={20} />,
      label: "Заказы",
      value: ordersStore.orders.length,
      tint: "#111111",
      tab: "all",
    },
    {
      icon: <FiClock size={20} />,
      label: "Ожидают",
      value: awaiting,
      tint: "#f5a623",
      tab: "awaiting",
    },
    {
      icon: <FiTruck size={20} />,
      label: "В пути",
      value: shipping,
      tint: "#007aff",
      tab: "shipping",
    },
    {
      icon: <FiCheck size={20} />,
      label: "Получены",
      value: received,
      tint: "#34c759",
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
          {orderTiles.map((t) => (
            <button
              key={t.label}
              className={styles.orderTile}
              onClick={() => navigate(`/orders?tab=${t.tab}`)}
            >
              <span className={styles.orderIcon} style={{ background: t.tint }}>
                {t.icon}
              </span>
              {dataLoading ? (
                <Skeleton width={26} height={16} radius={4} />
              ) : (
                <span className={styles.orderValue}>{t.value}</span>
              )}
              <span className={styles.orderLabel}>{t.label}</span>
            </button>
          ))}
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
