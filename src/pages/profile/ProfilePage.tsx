import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { observer } from "mobx-react-lite";
import {
  FiChevronRight,
  FiCreditCard,
  FiGift,
  FiHeart,
  FiMapPin,
  FiSettings,
  FiShield,
  FiShoppingBag,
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
    const t = setTimeout(() => {
      void favoritesStore.ensureLoaded();
      void catalogStore.load();
      void ordersStore.ensureLoaded();
    }, 200);
    return () => clearTimeout(t);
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
  const awaiting = ordersStore.awaitingCount;
  const shipping = ordersStore.shippingCount;
  const received = ordersStore.receivedCount;
  const sliderStats = [
    { value: ordersStore.orders.length, label: "Заказы", path: "/orders" },
    { value: favoriteItems.length, label: "Избранное", path: "/favorites" },
    { value: bought, label: "Товаров" },
    { value: awaiting, label: "Ожидают", path: "/orders?tab=awaiting" },
    { value: shipping, label: "В пути", path: "/orders?tab=shipping" },
    { value: received, label: "Получены", path: "/orders?tab=received" },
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
  ].filter((section) => (section.items?.length ?? 0) > 0);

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

        {/* Слайдер статистики: листается влево, все показатели
            в одной ленте — компактнее и удобнее прежних двух секций. */}
        <div className={styles.statsSlider}>
          {sliderStats.map((s) => (
            <button
              key={s.label}
              type="button"
              className={styles.statCard}
              onClick={() => s.path && navigate(s.path)}
            >
              {dataLoading ? (
                <Skeleton width={32} height={20} radius={5} />
              ) : (
                <span className={styles.statValue}>{s.value}</span>
              )}
              <span className={styles.statLabel}>{s.label}</span>
            </button>
          ))}
          <span className={styles.statsScrollHint} aria-hidden />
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
