import { sellerStore } from "@/shared/stores/sellerStore";
import styles from "./Balance.module.scss";
import { FiCreditCard, FiDollarSign, FiEye, FiEyeOff, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import Skeleton from "@/shared/ui/Skeleton";
import { useCallback, useEffect, useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { leroyApi } from "@shared/api/leroyApi";
import type {
  PayoutMethodDto,
  SellerBalanceDto,
  PayoutMethodType,
  WalletTransactionDto,
} from "@shared/api/models";
import type { PayoutWidgetResult } from "./PayoutCardWidget";
import PayoutCardWidget from "./PayoutCardWidget";
import ModalSheet from "@shared/ui/ModalSheet/ModalSheet";

type Props = {
  formatMoney: (value: number | string) => string;
  formatDate: (value?: string | undefined) => string;
};

const maxDigits = (type: PayoutMethodType) => (type === "yoo_money" ? 16 : 19);

const normalizeNumber = (raw: string, type: PayoutMethodType) =>
  raw.replace(/\D/g, "").slice(0, maxDigits(type));

/** Номер карты/кошелька: только цифры, ограничение по длине, формат группами по 4. */
const formatNumber = (raw: string, type: PayoutMethodType) =>
  normalizeNumber(raw, type).replace(/(\d{4})(?=\d)/g, "$1 ");

const formatHolder = (raw: string) =>
  raw
    .replace(/[^A-Za-zА-Яа-яЁё\s'.-]/g, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, 64);

/** Проверка Луна (та же, что на сервере). */
function isLuhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

function validateNumber(type: PayoutMethodType, raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (type === "yoo_money") {
    if (!/^4100\d{7,12}$/.test(digits)) {
      return "Номер кошелька ЮMoney должен начинаться с 4100 (11–16 цифр)";
    }
    return "";
  }
  if (!/^\d+$/.test(digits)) return "Номер карты должен состоять из цифр";
  if (digits.length < 16 || digits.length > 19) {
    return "Номер карты должен содержать 16–19 цифр";
  }
  const first = digits.charCodeAt(0) - 48;
  if (first < 2 || first > 6) return "Неизвестный тип карты";
  if (!isLuhnValid(digits)) return "Неверный номер карты";
  return "";
}

const METHOD_LABELS: Record<PayoutMethodType, string> = {
  bank_card: "Карта",
  yoo_money: "ЮMoney",
  sbp: "СБП",
};

const MethodsBlock = observer(() => {
  const [formOpen, setFormOpen] = useState(false);
  const [type, setType] = useState<PayoutMethodType>("bank_card");
  const [number, setNumber] = useState("");
  const [holder, setHolder] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Режим привязки: live — виджет ЮKassa (токен), mock — номер карты (e2e).
  const mode = sellerStore.payoutMode;
  const gatewayId = sellerStore.payoutGatewayId;
  const useWidget = mode === "live" && type === "bank_card";
  const cardUnavailable = mode === "unconfigured" && type === "bank_card";
  const [balanceHidden, setBalanceHidden] = useState(false);
  const holderRef = useRef(holder);
  holderRef.current = holder;

  const methods = sellerStore.payoutMethods;
  const loading = sellerStore.payoutMethodsLoading;

  useEffect(() => {
    void sellerStore.loadPayoutMethods();
  }, []);

  /** Привязка по токену из виджета: PAN на сервер не попадает вовсе. */
  const bindFromWidget = useCallback(async (result: PayoutWidgetResult) => {
    setSaving(true);
    setFormError("");
    try {
      await sellerStore.addPayoutMethod({
        type: "bank_card",
        externalToken: result.payoutToken,
        maskedLast4: result.last4,
        holderName: holderRef.current.trim() || undefined,
      });
      setHolder("");
      setFormOpen(false);
    } catch (e) {
      setFormError(
        e instanceof Error && e.message ? e.message : "Не удалось привязать карту",
      );
    } finally {
      setSaving(false);
    }
  }, []);

  const onWidgetError = useCallback((message: string) => {
    setFormError(message);
  }, []);

  const submit = async () => {
    const normalized = normalizeNumber(number, type);
    const error = validateNumber(type, normalized);
    if (error) {
      setFormError(error);
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await sellerStore.addPayoutMethod({
        type,
        cardNumber: normalized,
        holderName: holder.trim() || undefined,
      });
      setNumber("");
      setHolder("");
      setFormOpen(false);
    } catch (e) {
      setFormError(
        e instanceof Error && e.message ? e.message : "Не удалось привязать способ",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await sellerStore.removePayoutMethod(id);
    } catch {
      // Ошибка удаления не критична — список обновится при перезагрузке.
    }
  };

  const makeDefault = async (id: string) => {
    try {
      await sellerStore.makeDefaultPayoutMethod(id);
    } catch {
      // ignore
    }
  };

  return (
    <div className={styles.recentList}>
      <h3 className={styles.sectionTitle}>Способы вывода</h3>

      {loading && methods.length === 0 ? (
        <div className={styles.recentRow}>
          <Skeleton width={140} height={16} radius={6} />
          <Skeleton width={60} height={14} radius={4} />
        </div>
      ) : (
        methods.map((m: PayoutMethodDto) => (
          <div key={m.id} className={styles.methodRow}>
            <div className={styles.methodInfo}>
              <span className={styles.methodTitle}>
                {METHOD_LABELS[m.type] ?? m.type} {m.maskedNumber}
              </span>
              <span className={styles.methodSub}>
                {m.holderName ? `${m.holderName} · ` : ""}
                {m.isDefault ? "По умолчанию" : formatDateSafe(m.createdAt)}
              </span>
            </div>
            <div className={styles.methodActions}>
              {!m.isDefault && (
                <button
                  type="button"
                  className={styles.methodBtn}
                  onClick={() => void makeDefault(m.id)}
                >
                  Сделать основным
                </button>
              )}
              <button
                type="button"
                className={styles.methodIconBtn}
                onClick={() => void remove(m.id)}
                aria-label="Удалить способ вывода"
              >
                <FiTrash2 size={15} />
              </button>
            </div>
          </div>
        ))
      )}

      <button
        type="button"
        className={styles.addMethodBtn}
        onClick={() => setFormOpen(true)}
      >
        <FiPlus size={16} />
        Добавить способ вывода
      </button>

      <ModalSheet
        open={formOpen}
        onClose={() => {
          if (saving) return;
          setFormOpen(false);
          setFormError("");
        }}
        ariaLabel="Добавить способ вывода"
        className={styles.methodSheet}
        zIndex={100}
      >
        <div className={styles.methodForm}>
          <div className={styles.handle} />
          <div className={styles.methodFormHead}>
            <div>
              <span className={styles.methodFormTitle}>Способ вывода</span>
              <p className={styles.methodFormSub}>
                {type === "yoo_money"
                  ? "Привяжите кошелёк ЮMoney для получения выплат."
                  : "Привяжите банковскую карту для получения выплат."}
              </p>
            </div>
            <button
              type="button"
              className={styles.methodIconBtn}
              onClick={() => {
                if (saving) return;
                setFormOpen(false);
                setFormError("");
              }}
              aria-label="Закрыть"
            >
              <FiX size={18} />
            </button>
          </div>

          <div className={styles.methodTypeRow}>
            {(["bank_card", "yoo_money"] as PayoutMethodType[]).map((t) => (
              <button
                key={t}
                type="button"
                className={type === t ? styles.methodTypeActive : styles.methodType}
                onClick={() => {
                  setType(t);
                  setNumber("");
                  setFormError("");
                }}
              >
                <FiCreditCard size={16} />
                {METHOD_LABELS[t]}
              </button>
            ))}
          </div>

          {/* ── «Кошелёк»: стопка карт из кармашка (как в референсе) ── */}
          <div className={styles.walletScene}>
            <div className={styles.walletCardBack} aria-hidden="true" />
            <div className={`${styles.walletCardBack} ${styles.walletCardBackSecond}`} aria-hidden="true" />
            <div
              className={`${styles.walletCardMain} ${
                type === "yoo_money" ? styles.walletCardYoo : styles.walletCardBlue
              }`}
            >
              <div className={styles.cardBrandRow}>
                <span className={styles.cardBrand}>
                  Avelon<span className={styles.cardBrandAccent}>Pay</span>
                </span>
                <span className={styles.cardTag}>
                  {type === "yoo_money" ? "кошелёк" : "выплата"}
                </span>
              </div>
              <div className={styles.cardNumRow}>
                {(() => {
                  const digits = normalizeNumber(number, type);
                  if (useWidget || !digits) {
                    return type === "yoo_money" ? "4100 •••• ••••" : "•••• •••• •••• ••••";
                  }
                  return `•••• ${digits.slice(-4)}`;
                })()}
              </div>
              <div className={styles.cardHolderRow}>
                {type === "yoo_money"
                  ? "ЮMONEY КОШЕЛЁК"
                  : holder.trim().toUpperCase() || "ИМЯ ДЕРЖАТЕЛЯ"}
              </div>
            </div>
            <div className={styles.walletPocket}>
              <div className={styles.pocketInfo}>
                <span className={styles.pocketLabel}>Баланс магазина</span>
                <span className={styles.pocketBalance}>
                  {balanceHidden
                    ? "••••• ₽"
                    : `${Math.round(
                        Number(sellerStore.balance?.available ?? 0),
                      ).toLocaleString("ru-RU")} ₽`}
                </span>
              </div>
              <button
                type="button"
                className={styles.pocketEye}
                onClick={() => setBalanceHidden((v) => !v)}
                aria-label={
                  balanceHidden ? "Показать баланс" : "Скрыть баланс"
                }
              >
                {balanceHidden ? <FiEye size={18} /> : <FiEyeOff size={18} />}
              </button>
            </div>
          </div>

          {useWidget ? (
            gatewayId ? (
              <div className={styles.formFields}>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Имя держателя (необязательно)</span>
                  <input
                    className={styles.input}
                    placeholder="IVAN IVANOV"
                    value={holder}
                    maxLength={64}
                    autoComplete="cc-name"
                    onChange={(e) => setHolder(formatHolder(e.target.value))}
                  />
                  <span className={styles.fieldHint}>Как указано на карте.</span>
                </div>
                <div className={styles.widgetWrap}>
                  <p className={styles.secureNote}>
                    Номер карты вводится в защищённой форме ЮKassa. Мы не храним данные вашей карты.
                  </p>
                  <PayoutCardWidget
                    gatewayId={gatewayId}
                    onToken={(result) => void bindFromWidget(result)}
                    onError={onWidgetError}
                  />
                </div>
              </div>
            ) : (
              <p className={styles.cardUnavailable}>
                Привязка банковской карты появится после подключения платформой
                шлюза выплат ЮKassa. Сейчас можно привязать кошелёк ЮMoney.
              </p>
            )
          ) : (
            <div className={styles.formFields}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>
                  {type === "yoo_money" ? "Номер кошелька" : "Номер карты"}
                </span>
                <input
                  className={styles.input}
                  inputMode="numeric"
                  autoComplete={type === "yoo_money" ? "off" : "cc-number"}
                  placeholder={type === "yoo_money" ? "4100 1111 2222 333" : "0000 0000 0000 0000"}
                  value={formatNumber(number, type)}
                  maxLength={type === "yoo_money" ? 19 : 23}
                  onChange={(e) => {
                    setNumber(normalizeNumber(e.target.value, type));
                    setFormError("");
                  }}
                />
                <span className={styles.fieldHint}>
                  {type === "yoo_money"
                    ? "11–16 цифр, номер начинается с 4100"
                    : "16–19 цифр. Номер используется только для привязки способа вывода."}
                </span>
              </label>

              {type === "bank_card" && (
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Имя держателя (необязательно)</span>
                  <input
                    className={styles.input}
                    placeholder="IVAN IVANOV"
                    value={holder}
                    maxLength={64}
                    autoComplete="cc-name"
                    onChange={(e) => setHolder(formatHolder(e.target.value))}
                  />
                  <span className={styles.fieldHint}>Как указано на карте.</span>
                </label>
              )}
            </div>
          )}

          {formError && <p className={styles.payoutError}>{formError}</p>}

          {/* Кнопка внизу формы — во всех режимах. В manual-режиме она
              отправляет форму; в widget — подсказывает завершить ввод в
              защищённой форме ЮKassa (карта привяжется сама); в
              unconfigured — заблокирована с пояснением выше. */}
          {(() => {
            const digits = normalizeNumber(number, type);
            const minLen = type === "yoo_money" ? 11 : 16;
            const canSubmit =
              !useWidget &&
              !cardUnavailable &&
              !saving &&
              digits.length >= minLen;
            const hint =
              useWidget
                ? "Завершите ввод карты в защищённой форме ЮKassa выше — карта привяжется автоматически"
                : cardUnavailable
                  ? "Станет доступной после подключения шлюза выплат"
                  : !canSubmit && !saving
                    ? type === "yoo_money"
                      ? "Введите номер кошелька (от 11 цифр), чтобы активировать кнопку"
                      : "Введите номер карты (от 16 цифр), чтобы активировать кнопку"
                    : null;
            return (
              <div className={styles.submitWrap}>
                <button
                  type="button"
                  className={
                    canSubmit ? styles.payoutBtn : styles.payoutBtnDisabled
                  }
                  disabled={!canSubmit}
                  onClick={() => void submit()}
                >
                  <FiPlus size={16} />
                  {saving ? "Привязываем…" : "Привязать карту"}
                </button>
                {hint && <p className={styles.submitHint}>{hint}</p>}
                {useWidget && saving && (
                  <p className={styles.payoutSuccess}>Привязываем карту…</p>
                )}
              </div>
            );
          })()}
        </div>
      </ModalSheet>
    </div>
  );
});

/** Дата привязки в подписи способа. */
function formatDateSafe(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("ru-RU");
  } catch {
    return "";
  }
}

const Balance = ({ formatMoney, formatDate }: Props) => {
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethodId, setPayoutMethodId] = useState("");
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutError, setPayoutError] = useState("");
  const [payoutSuccess, setPayoutSuccess] = useState("");
  const [earnings, setEarnings] = useState<WalletTransactionDto[]>([]);

  const balance = sellerStore.balance;
  const methods = sellerStore.payoutMethods;

  useEffect(() => {
    let alive = true;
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
    if (methods.length > 0 && !payoutMethodId) {
      setPayoutError("Выберите способ вывода");
      return;
    }

    setPayoutLoading(true);
    setPayoutError("");
    setPayoutSuccess("");
    try {
      const result = await leroyApi.requestPayout(amount, payoutMethodId || undefined);
      setPayoutAmount("");
      const state = result.autoPayout?.state;
      if (state === "sent") {
        setPayoutSuccess(
          result.status === "completed"
            ? "Выплата отправлена на выбранный способ — деньги придут в течение пары минут."
            : "Заявка отправлена в банк. Статус обновится автоматически.",
        );
      } else if (result.autoPayout?.message) {
        setPayoutSuccess(result.autoPayout.message);
      } else {
        setPayoutSuccess("Запрос на выплату отправлен. Ожидайте обработки.");
      }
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

      {methods.length > 0 && (
        <div className={styles.payoutForm}>
          <select
            className={styles.select}
            value={payoutMethodId}
            onChange={(e) => {
              setPayoutMethodId(e.target.value);
              setPayoutError("");
              setPayoutSuccess("");
            }}
            aria-label="Способ вывода"
          >
            <option value="">Выберите способ вывода</option>
            {methods.map((m) => (
              <option key={m.id} value={m.id}>
                {METHOD_LABELS[m.type] ?? m.type} {m.maskedNumber}
                {m.isDefault ? " (по умолчанию)" : ""}
              </option>
            ))}
          </select>
        </div>
      )}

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

      <MethodsBlock />

      {loading ? (
        <div className={styles.recentList}>
          <h3 className={styles.sectionTitle}>История</h3>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className={styles.recentRow}>
              <Skeleton width={40} height={40} radius={20} />
              <div>
                <Skeleton width={110} height={14} radius={4} />
                <Skeleton width={70} height={11} radius={4} />
              </div>
              <Skeleton width={70} height={14} radius={4} />
            </div>
          ))}
        </div>
      ) : (
        <HistoryBlock
          earnings={earnings}
          payouts={balance?.recentPayouts ?? []}
          formatMoney={formatMoney}
          formatDate={formatDate}
        />
      )}
    </div>
  );
};

/** Элемент объединённой истории. */
interface HistoryItem {
  id: string;
  title: string;
  /** Строка даты и времени под названием. */
  subtitle: string;
  amount: number;
  /** Статус — только у выплат. */
  status?: "pending" | "processing" | "completed" | "failed";
  statusReason?: string | null;
  at: Date;
}

const STATUS_LABELS: Record<NonNullable<HistoryItem["status"]>, string> = {
  pending: "В очереди",
  processing: "В обработке",
  completed: "Выплачено",
  failed: "Не удалось",
};

const txTitle = (t: WalletTransactionDto): string => {
  const reason = (t.meta as { reason?: string } | null | undefined)?.reason;
  if (reason === "seller_earnings") return "Начисление за заказ";
  if (reason === "seller_earnings_reversed") return "Возврат начисления";
  if (t.type === "payout") return "Выплата";
  if (t.type === "refund") return "Возврат";
  if (t.type === "adjustment") return "Корректировка";
  return t.type;
};

const monthLabel = (d: Date): string => {
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("ru-RU", {
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  });
};

/**
 * Объединённая история: начисления/возвраты из ledger + заявки на выплату
 * (со статусами шлюза). Заявка и её списание показываются одной строкой —
 * как в референсе «Transactions»: иконка, название, дата, сумма, статус.
 */
const HistoryBlock = observer(function HistoryBlock({
  earnings,
  payouts,
  formatMoney,
  formatDate,
}: {
  earnings: WalletTransactionDto[];
  payouts: SellerBalanceDto["recentPayouts"];
  formatMoney: (value: number | string) => string;
  formatDate: (value?: string | undefined) => string;
}) {
  const items: HistoryItem[] = [
    ...payouts.map((p) => ({
      id: `p-${p.id}`,
      title: "Выплата",
      subtitle: formatDate(p.createdAt),
      amount: Number(p.amount),
      status: p.status,
      statusReason: p.failureReason,
      at: new Date(p.createdAt),
    })),
    ...earnings
      .filter((t) => t.type !== "payout") // списание выплаты показываем строкой заявки
      .map((t) => ({
        id: `t-${t.id}`,
        title: txTitle(t),
        subtitle: formatDate(t.createdAt),
        amount: Number(t.amount),
        at: new Date(t.createdAt),
      })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  if (items.length === 0) {
    return (
      <div className={styles.recentList}>
        <h3 className={styles.sectionTitle}>История</h3>
        <p className={styles.historyEmpty}>
          Здесь появится история начислений и выплат
        </p>
      </div>
    );
  }

  // Группировка по месяцам, как в референсе.
  const groups: { label: string; items: HistoryItem[] }[] = [];
  for (const item of items) {
    const label = monthLabel(item.at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }

  return (
    <div className={styles.recentList}>
      <h3 className={styles.sectionTitle}>История</h3>
      {groups.map((group) => (
        <div key={group.label}>
          <p className={styles.historyMonth}>{group.label}</p>
          <div className={styles.historyCard}>
            {group.items.map((item, idx) => {
              const positive = item.amount >= 0;
              const statusLabel =
                item.status === undefined
                  ? null
                  : item.status === "failed" && item.statusReason
                    ? `Не удалось — ${item.statusReason}`
                    : STATUS_LABELS[item.status];
              return (
                <div
                  key={item.id}
                  className={
                    idx === group.items.length - 1
                      ? `${styles.historyRow} ${styles.historyRowLast}`
                      : styles.historyRow
                  }
                >
                  <span
                    className={`${styles.historyIcon} ${
                      item.status ? styles.historyIconPayout : styles.historyIconIn
                    }`}
                    style={
                      !item.status
                        ? { color: positive ? "#34c759" : "#ff3b30" }
                        : undefined
                    }
                    aria-hidden="true"
                  >
                    {item.status ? <FiDollarSign size={15} /> : positive ? "+" : "−"}
                  </span>
                  <span className={styles.historyMain}>
                    <span className={styles.historyTitle}>{item.title}</span>
                    <span className={styles.historySub}>{item.subtitle}</span>
                  </span>
                  <span className={styles.historyRight}>
                    <span
                      className={styles.historyAmount}
                      style={{ color: positive ? "#34c759" : undefined }}
                    >
                      {positive ? "+" : "−"}
                      {formatMoney(Math.abs(item.amount))}
                    </span>
                    {statusLabel && (
                      <span
                        className={styles.historyStatus}
                        style={{
                          color: item.status === "completed" ? "#34c759" : undefined,
                        }}
                      >
                        {statusLabel}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
});

export default observer(Balance);
