import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react-lite";
import { FiCreditCard, FiEye, FiPackage, FiRefreshCw, FiShoppingBag, FiStar } from "react-icons/fi";
import type { ProductDto, RawSellerOrder } from "@shared/api/models";
import { lazy, Suspense } from "react";

import { leroyApi } from "@shared/api/leroyApi";
import { sellerStore } from "@shared/stores/sellerStore";

import PageContainer from "@shared/ui/PageContainer";
import { StorePageSkeleton } from "@shared/ui/Skeletons";
import StoreStatusBadge from "@shared/ui/store/StoreStatusBadge";
import { ProductFormSheet } from "@widgets/store/CreateSheets";
import styles from "./MyStorePage.module.scss";
import Items from "./TabComponents/Items/Items";
import Orders from "./TabComponents/Orders/Orders";
import Balance from "./TabComponents/Balance/Balance";
import Tabs from "./TabComponents/Tabs/Tabs";
import EmptyStore from "./TabComponents/EmptyStore/EmptyStore";
import { FormatMoney } from "@/shared/lib/formatMoney";
import { FormatCompact } from "@/shared/lib/formatCompact";
import { FormatDate } from "@/shared/lib/formatDate";

const SellerOrderSheet = lazy(() => import("@widgets/seller/SellerOrderSheet"));

type Tab = "items" | "orders" | "balance";

const MyStorePage = observer(function MyStorePage() {
  const [tab, setTab] = useState<Tab>("items");
  const [storeOpen, setStoreOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDto | undefined>(
    undefined,
  );
  const [selectedOrder, setSelectedOrder] = useState<RawSellerOrder | null>(
    null,
  );
  const [statusLoading, setStatusLoading] = useState(false);
  const [storeResubmitting, setStoreResubmitting] = useState(false);

  useEffect(() => {
    void sellerStore.ensureLoaded();
  }, []);

  useEffect(() => {
    if (tab === "orders") void sellerStore.loadOrders();
    if (tab === "balance") void sellerStore.loadBalance();
  }, [tab]);

  const seller = sellerStore.seller;
  const dashboard = sellerStore.dashboard;

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Удалить товар?")) return;
    try {
      await leroyApi.deleteProduct(id);
      sellerStore.removeProduct(id);
    } catch {
      console.log("Failed to delete product");
    }
  };

  const handleUpdateStatus = async (orderId: string, status: string) => {
    setStatusLoading(true);
    try {
      const updated = await leroyApi.updateSellerOrderStatus(orderId, status);
      sellerStore.updateOrder(updated);
      setSelectedOrder((current) =>
        current?.id === orderId ? updated : current,
      );
    } catch {
      console.log("Failed to update order status");
    } finally {
      setStatusLoading(false);
    }
  };

  const handleResubmitStore = async () => {
    if (!seller?.id) return;
    setStoreResubmitting(true);
    try {
      const updated = await leroyApi.resubmitStore(seller.id);
      sellerStore.updateStore(updated);
    } catch {
      console.log("Failed to resubmit store");
    } finally {
      setStoreResubmitting(false);
    }
  };

  const handleResubmitProduct = async (id: string) => {
    try {
      const updated = await leroyApi.resubmitProduct(id);
      sellerStore.updateProduct(updated);
    } catch {
      console.log("Failed to resubmit product");
    }
  };

  const handleProductDone = () => {
    setProductOpen(false);
    // Refresh products and dashboard counters so the new/updated item appears immediately.
    void sellerStore.refresh();
  };

  if (sellerStore.loading && !sellerStore.loaded) {
    return (
      <div className={styles.page}>
        <StorePageSkeleton />
      </div>
    );
  }

  if (!seller) {
    return <EmptyStore storeOpen={storeOpen} setStoreOpen={setStoreOpen} />;
  }

  const stats = [
    {
      value: FormatCompact(dashboard?.totalOrders ?? 0),
      label: "Заказов",
      icon: <FiShoppingBag size={16} />,
      tint: "var(--tint-blue)",
      color: "#007aff",
    },
    {
      value: dashboard?.totalProducts ?? 0,
      label: "Товаров",
      icon: <FiPackage size={16} />,
      tint: "var(--tint-purple)",
      color: "#a88bff",
    },
    {
      value: Number(dashboard?.rating ?? 0).toFixed(1),
      label: "Рейтинг",
      icon: <FiStar size={16} />,
      tint: "var(--tint-orange)",
      color: "#f5a623",
    },
    {
      value: FormatCompact(dashboard?.productViews ?? 0),
      label: "Просмотров",
      icon: <FiEye size={16} />,
      tint: "var(--tint-gray)",
      color: "#8e8e93",
    },
  ];

  return (
    <div className={styles.page}>
      <PageContainer>
        <div className={styles.sellerHeader}>
          <img
            className={styles.sellerAvatar}
            src={seller.avatar}
            alt={seller.name}
          />
          <div className={styles.sellerInfo}>
            <div className={styles.sellerNameRow}>
              <h1 className={styles.sellerName}>{seller.name}</h1>
              <StoreStatusBadge seller={seller} />
              {seller.moderationStatus === "rejected" && (
                <button
                  type="button"
                  className={styles.resubmitBtn}
                  disabled={storeResubmitting}
                  onClick={() => void handleResubmitStore()}
                >
                  <FiRefreshCw size={13} /> На проверку
                </button>
              )}
            </div>
            <p className={styles.sellerDesc}>{seller.description}</p>
          </div>
        </div>

        <div className={styles.statsBento}>
          {sellerStore.deliveryConfigured === false && (
            <div className={styles.deliveryNotice}>
              <span className={styles.deliveryNoticeText}>
                Настройте доставку СДЭК — без неё покупатели не смогут оформить
                ваши товары.
              </span>
              <Link to="/my-store/edit" className={styles.deliveryNoticeLink}>
                Настроить
              </Link>
            </div>
          )}

          {/* Баланс — герой статистики: деньги важнее счётчиков */}
          <div className={styles.statsHero}>
            <span className={styles.statsHeroIcon}>
              <FiCreditCard size={18} />
            </span>
            <span className={styles.statsHeroInfo}>
              <span className={styles.statsHeroValue}>
                {FormatMoney(dashboard?.balance ?? 0)} ₽
              </span>
              <span className={styles.statsHeroLabel}>Баланс</span>
            </span>
          </div>

          <div className={styles.statsGrid}>
            {stats.map((s) => (
              <div className={styles.statCard} key={s.label}>
                <span
                  className={styles.statCardIcon}
                  style={{ background: s.tint, color: s.color }}
                >
                  {s.icon}
                </span>
                <span className={styles.statCardInfo}>
                  <span className={styles.statCardValue}>{s.value}</span>
                  <span className={styles.statCardLabel}>{s.label}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <Tabs tab={tab} setTab={setTab} />

        <div className={styles.tabContent}>
          {tab === "items" && (
            <Items
              setEditingProduct={setEditingProduct}
              setProductOpen={setProductOpen}
              handleDeleteProduct={handleDeleteProduct}
              handleResubmitProduct={handleResubmitProduct}
            />
          )}

          {tab === "orders" && (
            <Orders
              formatDate={FormatMoney}
              formatMoney={FormatMoney}
              setSelectedOrder={setSelectedOrder}
            />
          )}

          {tab === "balance" && (
            <Balance formatDate={FormatDate} formatMoney={FormatMoney} />
          )}
        </div>
      </PageContainer>

      <Suspense fallback={null}>
        <SellerOrderSheet
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={handleUpdateStatus}
          loading={statusLoading}
        />
      </Suspense>

      <ProductFormSheet
        open={productOpen}
        onClose={() => setProductOpen(false)}
        onDone={handleProductDone}
        mode={editingProduct ? "edit" : "create"}
        initialProduct={editingProduct}
      />
    </div>
  );
});

export default MyStorePage;
