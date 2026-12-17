import { useEffect, useState } from "react";
import { observer } from "mobx-react-lite";
import {
  FiCheck,
  FiCopy,
  FiGift,
  FiShare2,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";
import { referralsStore } from "@shared/stores/referralsStore";
import PageContainer from "@shared/ui/PageContainer";
import PageHeader from "@shared/ui/PageHeader";
import Skeleton from "@shared/ui/Skeleton";
import { trackAnalytics } from "@shared/lib/analytics";
import { formatMoney, formatDate } from "@shared/lib/admin";
import { REFERRAL_PROMO_UNTIL } from "@shared/lib/referralCode";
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
      `Заходи на Avelon Marketplace — маркетплейс одежды прямо в Telegram. По моей ссылке получишь 200 ₽ бонуса на первый заказ от 1500 ₽! Акция до ${REFERRAL_PROMO_UNTIL}.`,
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
    trackAnalytics([{ type: "product_view", metadata: { action: "referral_share" } }]);
  };

  const stats = referralsStore.stats;
  const rewards = referralsStore.rewards;
  const visibleRewards = rewardsExpanded
    ? rewards.items
    : rewards.items.slice(0, 5);

  return (
    <div className="page-wrapper">
      <PageContainer>
        <PageHeader title="Приглашай друзей" />

        {/* ── Промо: правила программы одним взглядом ───────────────────
            Живой градиент одинаков в обеих темах (как у финтех-промо),
            поверх — настоящие стеклянные чипы с блюром амбиентного слоя. */}
        <section className={styles.promo}>
          <span className={styles.promoGlow} aria-hidden />
          <div className={styles.promoIcon}>
            <FiGift size={24} />
          </div>
          <span className={styles.promoChip}>Тебе — 10% от заказа · до 300 ₽</span>
          <p className={styles.promoValue}>200 ₽</p>
          <p className={styles.promoValueLabel}>
            другу на первый заказ от 1 500 ₽
          </p>
          <p className={styles.promoNote}>
            Акция действует до {REFERRAL_PROMO_UNTIL}. Бонусы тратятся на
            покупки и не выводятся.
          </p>
        </section>

        {/* ── Код приглашения ─────────────────────────────────────────── */}
        {referralsStore.loading ? (
          <div className={styles.linkSkeleton}>
            <Skeleton width="100%" height={92} radius={24} />
          </div>
        ) : referralsStore.code ? (
          <section className={styles.linkCard}>
            <span className={styles.linkLabel}>Твой код приглашения</span>
            <div className={styles.codeWrap}>
              <span className={styles.code}>{referralsStore.code}</span>
            </div>
            <div className={styles.linkActions}>
              <button
                type="button"
                className={`${styles.btnGhost} ${copied ? styles.btnCopied : ""}`}
                onClick={() => void handleCopy()}
              >
                {copied ? <FiCheck size={16} /> : <FiCopy size={16} />}
                {copied ? "Скопировано" : "Скопировать"}
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={handleShare}
              >
                <FiShare2 size={16} />
                Поделиться
              </button>
            </div>
          </section>
        ) : null}

        {/* ── Bento-статистика: заработанное — герой, счётчики — рядом ── */}
        <section className={styles.bento}>
          <div className={styles.cellFeatured}>
            <span className={styles.featuredIcon}>
              <FiTrendingUp size={18} />
            </span>
            <span className={styles.featuredInfo}>
              <span className={styles.featuredValue}>
                {formatMoney(stats.earnedTotal)}
              </span>
              <span className={styles.featuredLabel}>Заработано</span>
            </span>
          </div>
          <div className={styles.cellRow}>
            <div className={styles.cell}>
              <span className={styles.cellValue}>{stats.invited}</span>
              <span className={styles.cellLabel}>Приглашено</span>
            </div>
            <div className={styles.cell}>
              <span className={styles.cellValue}>{stats.purchased}</span>
              <span className={styles.cellLabel}>Купили</span>
            </div>
            <div className={styles.cell}>
              <span className={`${styles.cellValue} ${styles.valuePending}`}>
                {formatMoney(stats.pendingHold)}
              </span>
              <span className={styles.cellLabel}>В ожидании</span>
            </div>
          </div>
        </section>

        {/* ── История начислений: единая стеклянная карточка ──────────── */}
        {rewards.items.length > 0 && (
          <section className={styles.history}>
            <h3 className={styles.historyTitle}>История начислений</h3>
            <div className={styles.historyCard}>
              {visibleRewards.map((r, i) => (
                <RewardRow
                  key={r.id}
                  reward={r}
                  isLast={i === visibleRewards.length - 1}
                  formatMoney={formatMoney}
                  formatDate={formatDate}
                />
              ))}
            </div>
            {rewards.items.length > 5 && (
              <button
                type="button"
                className={styles.moreBtn}
                onClick={() => setRewardsExpanded((v) => !v)}
              >
                {rewardsExpanded
                  ? "Свернуть"
                  : `Показать все (${rewards.items.length})`}
              </button>
            )}
          </section>
        )}

        {/* ── Пустое состояние ─────────────────────────────────────────── */}
        {rewards.items.length === 0 && !referralsStore.rewardsLoading && (
          <section className={styles.empty}>
            <div className={styles.emptyIcon}>
              <FiUsers size={26} />
            </div>
            <p className={styles.emptyTitle}>Пока никого не пригласил</p>
            <p className={styles.emptyText}>
              Поделись ссылкой с друзьями — получишь 10% от их первого заказа
              (до 300 ₽), а друг — 200 ₽ на баланс.
            </p>
          </section>
        )}
      </PageContainer>
    </div>
  );
}

function RewardRow({
  reward,
  isLast,
  formatMoney,
  formatDate,
}: {
  reward: ReferralsRewardRow;
  isLast: boolean;
  formatMoney: (v: number | string) => string;
  formatDate: (v?: string) => string;
}) {
  const isReferrer = reward.role === "referrer";
  const amount = isReferrer ? reward.referrerAmount : reward.referredAmount;
  const label = isReferrer ? "Пригласил друга" : "Бонус за первый заказ";

  const amountClass =
    reward.status === "paid"
      ? styles.amountPaid
      : reward.status === "pending"
        ? styles.amountPending
        : styles.amountCancelled;

  const statusClass =
    reward.status === "paid"
      ? styles.statusPaid
      : reward.status === "pending"
        ? styles.statusPending
        : styles.statusCancelled;

  return (
    <div className={`${styles.row} ${isLast ? styles.rowLast : ""}`}>
      <span
        className={
          isReferrer ? styles.rowIconReferrer : styles.rowIconReferred
        }
      >
        {isReferrer ? <FiUsers size={16} /> : <FiGift size={16} />}
      </span>
      <span className={styles.rowInfo}>
        <span className={styles.rowLabel}>{label}</span>
        <span className={styles.rowDate}>{formatDate(reward.createdAt)}</span>
      </span>
      <span className={styles.rowRight}>
        <span className={amountClass}>{formatMoney(amount)}</span>
        <span className={statusClass}>{STATUS_LABELS[reward.status]}</span>
      </span>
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
