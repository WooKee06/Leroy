import { sellerStore } from "@/shared/stores/sellerStore";
import styles from "./Balance.module.scss";
import { FiDollarSign } from "react-icons/fi";
import { PayoutRow } from "./PayoutRow";
import Skeleton from "@/shared/ui/Skeleton";
import { useState } from "react";
import { leroyApi } from "@shared/api/leroyApi";

type Props = {
  formatMoney: (value: number | string) => string;
  formatDate: (value?: string | undefined) => string;
};

const Balance = ({ formatMoney, formatDate }: Props) => {
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutError, setPayoutError] = useState("");
  const [payoutSuccess, setPayoutSuccess] = useState("");

  const balance = sellerStore.balance;

  const handlePayoutAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^\d]/g, "");
    setPayoutAmount(value);
    setPayoutError("");
    setPayoutSuccess("");
  };

  const requestPayout = async () => {
    const amount = Number(payoutAmount);
    if (!amount || payoutLoading) return;
    if (amount <= 0) {
      setPayoutError("Сумма должна быть больше нуля");
      return;
    }
    if (balance && amount > Number(balance.available)) {
      setPayoutError("Сумма превышает доступный баланс");
      return;
    }

    setPayoutLoading(true);
    setPayoutError("");
    setPayoutSuccess("");
    try {
      await leroyApi.requestPayout(amount);
      setPayoutAmount("");
      setPayoutSuccess("Запрос на выплату отправлен. Ожидайте обработки.");
      // available и список выплат обновляются с сервера
      await sellerStore.loadBalance(true);
    } catch (e) {
      setPayoutError(
        e instanceof Error ? e.message : "Не удалось запросить выплату",
      );
    } finally {
      setPayoutLoading(false);
    }
  };

  const loading = sellerStore.balanceLoading && !balance;

  return (
    <div className={styles.balanceTab}>
      <div className={styles.metricCard}>
        <span className={styles.metricValue}>
          {loading ? (
            <Skeleton width={80} height={22} radius={6} />
          ) : (
            formatMoney(balance?.available ?? 0)
          )}
        </span>
        <span className={styles.metricLabel}>Доступно</span>
      </div>
      <div className={styles.metricCard}>
        <span className={styles.metricValue}>
          {loading ? (
            <Skeleton width={80} height={22} radius={6} />
          ) : (
            formatMoney(balance?.pending ?? 0)
          )}
        </span>
        <span className={styles.metricLabel}>В обработке</span>
      </div>

      <div className={styles.payoutForm}>
        <input
          className={styles.input}
          inputMode="numeric"
          placeholder="Сумма выплаты"
          value={payoutAmount}
          onChange={handlePayoutAmountChange}
          disabled={loading || !balance}
        />
        <button
          className={styles.payoutBtn}
          disabled={
            loading ||
            payoutLoading ||
            !payoutAmount ||
            !balance ||
            Number(payoutAmount) > Number(balance.available)
          }
          onClick={() => void requestPayout()}
        >
          <FiDollarSign size={16} />
          {payoutLoading ? "Запрос…" : "Запросить выплату"}
        </button>
      </div>

      {payoutError && <p className={styles.payoutError}>{payoutError}</p>}
      {payoutSuccess && (
        <p className={styles.payoutSuccess}>{payoutSuccess}</p>
      )}

      {loading ? (
        <div className={styles.recentList}>
          <h3 className={styles.sectionTitle}>Выплаты</h3>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className={styles.recentRow}>
              <Skeleton width={80} height={16} radius={4} />
              <Skeleton width={60} height={14} radius={4} />
              <Skeleton width={70} height={14} radius={4} />
            </div>
          ))}
        </div>
      ) : balance && balance.recentPayouts.length > 0 ? (
        <div className={styles.recentList}>
          <h3 className={styles.sectionTitle}>Выплаты</h3>
          {balance.recentPayouts.map((p) => (
            <PayoutRow
              key={p.id}
              payout={p}
              formatMoney={formatMoney}
              formatDate={formatDate}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default Balance;
