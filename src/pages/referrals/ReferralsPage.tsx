import { useEffect, useState } from "react";
import { observer } from "mobx-react-lite";
import { FiCopy, FiGift, FiShare2, FiUsers } from "react-icons/fi";
import { referralsStore } from "@shared/stores/referralsStore";
import PageContainer from "@shared/ui/PageContainer";
import PageHeader from "@shared/ui/PageHeader";
import Skeleton from "@shared/ui/Skeleton";
import { trackAnalytics } from "@shared/lib/analytics";
import { formatMoney, formatDate } from "@shared/lib/admin";
import styles from "./ReferralsPage.module.scss";

const STATUS_LABELS: Record<string, string> = {
  pending: "В ожидании",
  paid: "Начислено",
  cancelled: "Отменено",
};

function ReferralsPageInner() {
  const [copied, setCopied] = useState(false);
  const [rewardsExpanded, setRewardsExpanded] = useState(false);

  useEffect(() => {
    void referralsStore.load();
    void referralsStore.loadRewards();
    trackAnalytics([{ type: "product_view", metadata: { page: "referrals" } }]);
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralsStore.webLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      trackAnalytics([{ type: "product_view", metadata: { action: "referral_copy" } }]);
    } catch {
      // clipboard может быть недоступен в WebView
    }
  };

  const handleShare = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(referralsStore.botLink)}&text=${encodeURIComponent(
      "Заходи на Avelon Marketplace — маркетплейс одежды прямо в Telegram. По моей ссылке получишь 200 ₽ бонуса на первый заказ от 1500 ₽!",
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
    trackAnalytics([{ type: "product_view", metadata: { action: "referral_share" } }]);
  };

  const stats = referralsStore.stats;
  const rewards = referralsStore.rewards;

  return (
    <div className="page-wrapper">
      <PageContainer>
        <PageHeader title="Приглашай друзей" />

        <div className={styles.hero}>
          <div className={styles.heroIcon}>
            <FiGift size={28} />
          </div>
          <h2 className={styles.heroTitle}>Делись ссылкой — зарабатывай</h2>
          <p className={styles.heroText}>
            Друг регистрируется по твоей ссылке и делает первый заказ от 1500 ₽:{" "}
            <b>он получает 200 ₽ на баланс</b>, ты —{" "}
            <b>10% от его заказа (до 300 ₽)</b>. Бонусы тратятся только на покупки.
          </p>
        </div>

        {referralsStore.loading ? (
          <div className={styles.linkSkeleton}>
            <Skeleton width="100%" height={52} radius={14} />
          </div>
        ) : referralsStore.code ? (
          <div className={styles.linkCard}>
            <div className={styles.linkRow}>
              <span className={styles.linkLabel}>Твоя ссылка</span>
              <span className={styles.linkCode}>{referralsStore.code}</span>
            </div>
            <div className={styles.linkActions}>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => void handleCopy()}
              >
                <FiCopy size={16} />
                {copied ? "Скопировано!" : "Скопировать"}
              </button>
              <button
                type="button"
                className={styles.linkBtnPrimary}
                onClick={handleShare}
              >
                <FiShare2 size={16} />
                Поделиться
              </button>
            </div>
          </div>
        ) : null}

        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.invited}</span>
            <span className={styles.statLabel}>Приглашено</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.purchased}</span>
            <span className={styles.statLabel}>Купили</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>
              {formatMoney(stats.earnedTotal)} ₽
            </span>
            <span className={styles.statLabel}>Заработано</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>
              {formatMoney(stats.pendingHold)} ₽
            </span>
            <span className={styles.statLabel}>В ожидании</span>
          </div>
        </div>

        {rewards.items.length > 0 && (
          <div className={styles.rewardsBlock}>
            <h3 className={styles.sectionTitle}>История начислений</h3>
            {!rewardsExpanded ? (
              <>
                {rewards.items.slice(0, 5).map((r) => (
                  <RewardRow key={r.id} reward={r} formatMoney={formatMoney} formatDate={formatDate} />
                ))}
                {rewards.items.length > 5 && (
                  <button
                    type="button"
                    className={styles.moreBtn}
                    onClick={() => setRewardsExpanded(true)}
                  >
                    Показать все ({rewards.items.length})
                  </button>
                )}
              </>
            ) : (
              <>
                {rewards.items.map((r) => (
                  <RewardRow key={r.id} reward={r} formatMoney={formatMoney} formatDate={formatDate} />
                ))}
                <button
                  type="button"
                  className={styles.moreBtn}
                  onClick={() => setRewardsExpanded(false)}
                >
                  Свернуть
                </button>
              </>
            )}
          </div>
        )}

        {rewards.items.length === 0 && !referralsStore.rewardsLoading && (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>
              <FiUsers size={26} />
            </div>
            <p className={styles.emptyText}>
              Пока никого не пригласил. Поделись ссылкой с друзьями —{" "}
              получишь 10% от их первого заказа (до 300 ₽).
            </p>
          </div>
        )}
      </PageContainer>
    </div>
  );
}

function RewardRow({
  reward,
  formatMoney,
  formatDate,
}: {
  reward: ReferralsRewardRow;
  formatMoney: (v: number | string) => string;
  formatDate: (v?: string) => string;
}) {
  const isReferrer = reward.role === "referrer";
  const amount = isReferrer ? reward.referrerAmount : reward.referredAmount;
  const label = isReferrer ? "Пригласил друга" : "Бонус за первый заказ";
  return (
    <div className={styles.rewardRow}>
      <div className={styles.rewardLeft}>
        <span className={styles.rewardLabel}>{label}</span>
        <span className={styles.rewardDate}>{formatDate(reward.createdAt)}</span>
      </div>
      <div className={styles.rewardRight}>
        <span
          className={styles.rewardAmount}
          style={{
            color:
              reward.status === "paid"
                ? "#34c759"
                : reward.status === "cancelled"
                  ? "#ff3b30"
                  : undefined,
          }}
        >
          {formatMoney(amount)} ₽
        </span>
        <span className={styles.rewardStatus}>{STATUS_LABELS[reward.status]}</span>
      </div>
    </div>
  );
}

// Локальный тип чтобы не тянуть весь DTO в подкомпонент.
type ReferralsRewardRow = {
  id: string;
  role: "referrer" | "referred";
  referrerAmount: number;
  referredAmount: number;
  status: string;
  createdAt: string;
};

const ReferralsPage = observer(ReferralsPageInner);

export default ReferralsPage;
