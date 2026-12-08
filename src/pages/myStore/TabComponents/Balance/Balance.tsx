import { sellerStore } from "@/shared/stores/sellerStore";
import styles from "./Balance.module.scss";
import { FiDollarSign } from "react-icons/fi";
import { PayoutRow } from "./PayoutRow";
import Skeleton from "@/shared/ui/Skeleton";
import { useEffect, useState } from "react";
import { leroyApi } from "@shared/api/leroyApi";
import type { WalletTransactionDto } from "@shared/api/models";

type Props = {
  formatMoney: (value: number | string) => string;
  formatDate: (value?: string | undefined) => string;
};

const Balance = ({ formatMoney, formatDate }: Props) => {
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutError, setPayoutError] = useState("");
  const [payoutSuccess, setPayoutSuccess] = useState("");
  const [earnings, setEarnings] = useState<WalletTransactionDto[]>([]);
  const [earningsLoading, setEarningsLoading] = useState(false);

  const balance = sellerStore.balance;

  useEffect(() => {
    let alive = true;
    setEarningsLoading(true);
    void leroyApi
      .walletTransactions({ limit: 20 })
      .then((res) => {
        if (!alive) return;
        setEarnings(
          res.items.filter((t) => {
            const reason = (t.meta as { reason?: string } | null | undefined)?.reason;
            return (
              t.type === "payout" ||
              t.type === "adjustment" ||
              t.type === "refund" ||
              reason === "seller_earnings" ||
              reason === "seller_earnings_reversed"
            );
          }),
        );
      })
      .catch(() => {
        // History is optional; balance summary is the primary signal.
      })
      .finally(() => {
        if (alive) setEarningsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [balance?.available, balance?.pending]);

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
      const msg = e instanceof Error ? e.message : "";
      if (/insufficient balance/i.test(msg)) {
        setPayoutError("Недостаточно средств для выплаты. Проверьте доступный баланс.");
      } else if (msg) {
        setPayoutError(msg);
      } else {
        setPayoutError("Не удалось запросить выплату");
      }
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

      {(earningsLoading || earnings.length > 0) && (
        <div className={styles.recentList}>
          <h3 className={styles.sectionTitle}>Начисления и выплаты</h3>
          {earningsLoading && earnings.length === 0 ? (
            Array.from({ length: 3 }, (_, i) => (
              <div key={i} className={styles.recentRow}>
                <Skeleton width={120} height={16} radius={4} />
                <Skeleton width={70} height={14} radius={4} />
              </div>
            ))
          ) : (
            earnings.map((t) => {
              const positive = Number(t.amount) >= 0;
              return (
                <div key={t.id} className={styles.recentRow}>
                  <div>
                    <div className={styles.recentAmount} style={{ color: positive ? '#34c759' : undefined }}>
                      {positive ? '+' : ''}{formatMoney(t.amount)}
                    </div>
                    <div className={styles.recentDate}>
                      {(() => {
                        const reason = (t.meta as { reason?: string } | null | undefined)?.reason;
                        if (reason === 'seller_earnings') return 'Начисление за заказ';
                        if (reason === 'seller_earnings_reversed') return 'Возврат начисления';
                        if (t.type === 'payout') return 'Выплата';
                        if (t.type === 'refund') return 'Возврат';
                        if (t.type === 'adjustment') return 'Корректировка';
                        return t.type;
                      })()}
                      {t.referenceId ? ` · ${String(t.referenceId).slice(0, 8)}` : ''}
                    </div>
                  </div>
                  <div className={styles.recentDate}>{formatDate(t.createdAt)}</div>
                </div>
              );
            })
          )}
        </div>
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
