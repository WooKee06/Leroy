import { createRoot } from "react-dom/client";
import App from "./app/App";
import { accountStore } from "@shared/stores/accountStore";
import { themeStore } from "@shared/stores/themeStore";
import "./app/styles/global.scss";
import { setupTelegramAppEvents } from "./shared/lib/telegram";
import { sellerStore } from "./shared/stores/sellerStore";

accountStore.initialize();
themeStore.initialize();

const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();

  setupTelegramAppEvents({
    onActivated: () => void sellerStore.loadOrders(true),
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
