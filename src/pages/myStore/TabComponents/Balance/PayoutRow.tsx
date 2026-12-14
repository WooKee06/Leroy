import { FiAlertCircle, FiCheckCircle, FiClock } from "react-icons/fi";
import styles from "./Balance.module.scss";

export function PayoutRow({
  payout,
  formatMoney,
  formatDate,
}: {
  payout: {
    id: string;
    amount: number | string;
    status: string;
    failureReason?: string | null;
    createdAt: string;
  };
  formatMoney: (value: number | string) => string;
  formatDate: (value?: string | undefined) => string;
}) {
  const statusLabels: Record<string, string> = {
    pending: "В очереди",
    processing: "В обработке",
    completed: "Выплачено",
    failed: "Ошибка выплаты",
  };
  const label = statusLabels[payout.status] ?? payout.status;
  const color =
    payout.status === "completed"
      ? "#34c759"
      : payout.status === "failed"
        ? "#ff3b30"
        : "#f5a623";
  const Icon =
    payout.status === "completed"
      ? FiCheckCircle
      : payout.status === "failed"
        ? FiAlertCircle
        : FiClock;

  return (
    <div className={styles.recentRow}>
      <span className={styles.recentAmount}>{formatMoney(payout.amount)}</span>
      <span
        className={styles.recentStatus}
        style={{ color, display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0 }}
        title={payout.status === "failed" ? (payout.failureReason || "Ошибка выплаты") : undefined}
      >
        <Icon size={14} style={{ flexShrink: 0 }} />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
      </span>
      <span className={styles.recentDate}>{formatDate(payout.createdAt)}</span>
    </div>
  );
}
