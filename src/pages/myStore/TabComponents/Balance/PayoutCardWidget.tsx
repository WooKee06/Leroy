import { useEffect, useRef, useState } from "react";

/**
 * Виджет сбора данных для выплат ЮKassa («PayoutsData»).
 *
 * PAN карты пользователь вводит на стороне ЮKassa — сервер получает только
 * синоним карты (`payout_token`) и маску (`last4`). Инициализация требует
 * agentId шлюза выплат (из «Настройки выплат» кабинета ЮKassa).
 *
 * Документация: https://yookassa.ru/developers/payouts/making-payouts/bank-card/using-payout-widget/implementing-widget
 */

const WIDGET_SCRIPT = "https://yookassa.ru/payouts-data/3.1.0/widget.js";

export interface PayoutWidgetResult {
  /** Синоним карты (payout_token) — уходит на сервер как externalToken. */
  payoutToken: string;
  /** Последние 4 цифры — для маски «•• 1234». */
  last4: string;
  cardType?: string;
  issuerName?: string;
}

interface PayoutsDataInstance {
  render(containerId: string): Promise<void>;
  clearListeners(): void;
}

interface PayoutsDataCtor {
  new (options: {
    type: "payout";
    account_id: string;
    success_callback: (data: {
      payout_token?: string;
      last4?: string;
      card_type?: string;
      issuer_name?: string;
    }) => void;
    error_callback: (error: { code?: string | number } | string) => void;
    customization?: { colors: Record<string, string> };
  }): PayoutsDataInstance;
}

declare global {
  interface Window {
    PayoutsData?: PayoutsDataCtor;
  }
}

/** Однократная загрузка библиотеки (глобальный `window.PayoutsData`). */
let scriptPromise: Promise<void> | null = null;

function loadWidgetScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("no window"));
  }
  if (window.PayoutsData) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${WIDGET_SCRIPT}"]`,
    );
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () =>
      reject(new Error("Не удалось загрузить виджет ЮKassa")),
    );
    if (!existing) {
      script.src = WIDGET_SCRIPT;
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return scriptPromise;
}

/** Цвета виджета под тему приложения (виджет требует HEX). */
function themeColors(): Record<string, string> {
  const styles = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => {
    const value = styles.getPropertyValue(name).trim();
    return /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;
  };
  return {
    background: pick("--bg-surface", "#F2F3F5"),
    text: pick("--text-primary", "#222222"),
    border: pick("--color-border", "#D4D4D4"),
    control_primary: pick("--text-accent", "#00BF96"),
  };
}

interface Props {
  gatewayId: string;
  onToken: (result: PayoutWidgetResult) => void;
  onError: (message: string) => void;
}

export default function PayoutCardWidget({ gatewayId, onToken, onError }: Props) {
  const containerId = useRef(
    `payout-widget-${Math.random().toString(36).slice(2, 10)}`,
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let instance: PayoutsDataInstance | null = null;

    loadWidgetScript()
      .then(() => {
        if (cancelled || !window.PayoutsData) return;
        const PayoutsData = window.PayoutsData;
        instance = new PayoutsData({
          type: "payout",
          account_id: gatewayId,
          success_callback: (data) => {
            if (cancelled) return;
            if (!data?.payout_token || !data?.last4) {
              onError("Не удалось получить токен карты. Попробуйте ещё раз.");
              return;
            }
            onToken({
              payoutToken: data.payout_token,
              last4: data.last4,
              cardType: data.card_type,
              issuerName: data.issuer_name,
            });
          },
          error_callback: (error) => {
            if (cancelled) return;
            const code =
              typeof error === "string" ? error : String(error?.code ?? "");
            onError(
              code
                ? `Не удалось обработать карту (код ${code}). Проверьте данные и попробуйте ещё раз.`
                : "Не удалось обработать карту. Попробуйте ещё раз.",
            );
          },
          customization: { colors: themeColors() },
        });
        // Перерисовываем в свой контейнер (SPA может монтировать много раз).
        const el = document.getElementById(containerId.current);
        if (el) el.innerHTML = "";
        return instance.render(containerId.current);
      })
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          onError(
            e instanceof Error && e.message
              ? e.message
              : "Не удалось загрузить виджет ЮKassa",
          );
        }
      });

    return () => {
      cancelled = true;
      // SPA-очистка: без clearListeners виджет копит колбэки между монтированиями.
      try {
        instance?.clearListeners();
      } catch {
        // no-op
      }
    };
  }, [gatewayId, onToken, onError]);

  return (
    <div className="payout-widget-mount">
      <div id={containerId.current} />
      {!ready && (
        <p style={{ fontSize: 13, color: "var(--text-tertiary)", margin: 0 }}>
          Загружаем защищённую форму ЮKassa…
        </p>
      )}
    </div>
  );
}
