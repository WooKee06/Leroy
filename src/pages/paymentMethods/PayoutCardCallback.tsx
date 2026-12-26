import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { observer } from "mobx-react-lite";
import { FiAlertCircle, FiCheck, FiCreditCard } from "react-icons/fi";
import { accountStore } from "@shared/stores/accountStore";
import { leroyApi } from "@shared/api/leroyApi";
import PageContainer from "@shared/ui/PageContainer";
import PageHeader from "@shared/ui/PageHeader";
import styles from "./PayoutCardCallback.module.scss";

type CallbackState = "processing" | "success" | "error";

function PayoutCardCallbackInner() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [state, setState] = useState<CallbackState>("processing");
  const [error, setError] = useState("");

  useEffect(() => {
    const run = async () => {
      // ЮKassa редиректит GET на наш url_success с параметрами формы cardauth.
      const synonim = params.get("skr_destinationCardSynonim");
      const panmask = params.get("skr_destinationCardPanmask");
      const accountNumber = params.get("accountNumber");
      const identificationStatus = params.get("identificationStatus");

      // Это url_error: ЮKassa прислала провал.
      if (params.get("identificationError") || identificationStatus === "error" || identificationStatus === "fail") {
        setState("error");
        setError(
          params.get("identificationError") ||
            "ЮKassa не смогла проверить данные. Попробуйте ещё раз.",
        );
        return;
      }

      if (!synonim || !panmask) {
        setState("error");
        setError("ЮKassa не прислала данные карты. Попробуйте ещё раз.");
        return;
      }

      // Маска из cardauth: "510612******3456" → последние 4.
      const last4 = panmask.replace(/\*/g, "").slice(-4);

      try {
        await leroyApi.createPayoutMethod({
          type: "bank_card",
          holderName: accountStore.displayName,
          externalToken: synonim,
          ymAccount: accountNumber ?? undefined,
          maskedLast4: last4,
          isDefault: true,
        });
        setState("success");
        // Автовозврат в магазин через полторы секунды — увидит «Карта
        // привязана!» и не застрянет на промежуточной странице.
        setTimeout(() => navigate("/my-store"), 1500);
      } catch (e) {
        setState("error");
        setError(
          e instanceof Error ? e.message : "Не удалось сохранить карту",
        );
      }
    };
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBack = () => navigate("/my-store");

  return (
    <div className="page-wrapper">
      <PageContainer>
        <PageHeader title="Привязка карты" />

        <div className={styles.card}>
          {state === "processing" && (
            <>
              <div className={styles.icon}>
                <FiCreditCard size={28} />
              </div>
              <h2 className={styles.title}>Сохраняем данные карты…</h2>
              <p className={styles.text}>
                Обрабатываем ответ от ЮKassa, секундочку.
              </p>
            </>
          )}

          {state === "success" && (
            <>
              <div className={`${styles.icon} ${styles.iconSuccess}`}>
                <FiCheck size={28} />
              </div>
              <h2 className={styles.title}>Карта привязана!</h2>
              <p className={styles.text}>
                Карта сохранена как способ вывода. Средства с баланса можно
                выводить на неё.
              </p>
              <button type="button" className={styles.btn} onClick={handleBack}>
                К способам вывода
              </button>
            </>
          )}

          {state === "error" && (
            <>
              <div className={`${styles.icon} ${styles.iconError}`}>
                <FiAlertCircle size={28} />
              </div>
              <h2 className={styles.title}>Не получилось</h2>
              <p className={styles.text}>{error}</p>
              <button type="button" className={styles.btn} onClick={handleBack}>
                Назад к способам вывода
              </button>
            </>
          )}
        </div>
      </PageContainer>
    </div>
  );
}

const PayoutCardCallback = observer(PayoutCardCallbackInner);

export default PayoutCardCallback;
