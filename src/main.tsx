import { createRoot } from "react-dom/client";
import App from "./app/App";
import { accountStore } from "@shared/stores/accountStore";
import { themeStore } from "@shared/stores/themeStore";
import "./app/styles/global.scss";
import { setupTelegramAppEvents } from "./shared/lib/telegram";
import {
  captureRefFromUrl,
  clearStoredRefCode,
  getStoredRefCode,
} from "./shared/lib/referralCode";
import { referralsStore } from "./shared/stores/referralsStore";

captureRefFromUrl(); // ?ref=КОД до рендера
accountStore.initialize();
themeStore.initialize();

const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();

  setupTelegramAppEvents({
    onActivated: () => {
      if (accountStore.role !== "seller") return;
      void import("@shared/stores/sellerStore").then(({ sellerStore }) =>
        sellerStore.loadOrders(true),
      );
    },
  });

  // Запуск из кнопки меню чата («Открыть Avelon» внизу) открывает приложение
  // в компактном окне, в отличие от Main Mini App из профиля бота. Просим тот
  // же фуллскрин (Bot API 8.0+); клиенты постарше и запуски, где фуллскрин
  // недоступен, это просто игнорируют — окно остаётся как было.
  if (tg.isVersionAtLeast?.("8.0")) {
    try {
      tg.requestFullscreen?.();
    } catch {
      /* fullscreen не поддержан для этого способа запуска */
    }
    // В фуллскрине шапка прозрачная: задаём цвет, чтобы статус-бар
    // оставался контрастным.
    tg.onEvent("fullscreenChanged", () => {
      tg.setHeaderColor?.("bg_color");
    });
  }

  const webApp = tg as typeof tg & {
    disableVerticalSwipes?: () => void;
  };

  webApp.disableVerticalSwipes?.();
}

createRoot(document.getElementById("root")!).render(<App />);

// Авто-применение реферального кода после инициализации аккаунта.
// Тихое: любые ошибки не ломают логин.
void (async () => {
  try {
    await accountStore.initialize();
    if (!accountStore.isAuthenticated) return;

    // Если бэк применил код при логине — не дублируем.
    const stored = getStoredRefCode();
    if (!stored) return;

    const pending = await referralsStore.loadPending();
    // pending с teaser = ещё не привязан и без заказов.
    if (pending?.teaser) {
      const result = await referralsStore.applyCode(stored);
      if (result.ok) {
        clearStoredRefCode();
        console.log("[referral]", result.message);
      }
    } else {
      // Уже привязан или бонус начислен — код не нужен.
      clearStoredRefCode();
    }
  } catch {
    // Тихо: рефералка никогда не ломает логин.
  }
})();
