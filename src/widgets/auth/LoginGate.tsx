import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { observer } from "mobx-react-lite";
import { FiExternalLink, FiX } from "react-icons/fi";
import { accountStore, type UserRole } from "@shared/stores/accountStore";
import { isOnWeb } from "@shared/lib/telegram";
import type { TelegramLoginUser } from "@shared/lib/telegram";
import { ApiError } from "@shared/api/client";
import TelegramLoginWidget from "./TelegramLoginWidget";
import styles from "./LoginGate.module.scss";

type AuthMode = "login" | "register";

const TG_BOT_USERNAME = import.meta.env
  .VITE_TELEGRAM_BOT_USERNAME as string | undefined;
const TG_REGISTER_URL = TG_BOT_USERNAME
  ? `https://t.me/${TG_BOT_USERNAME}?startapp=register`
  : undefined;

/**
 * Dev-панель существует только в dev-сборке. `import.meta.env.DEV` Vite
 * подставляет как `false` при `vite build`, поэтому ветка с панелью,
 * DEV_ACCOUNTS и handleDevLogin полностью вырезается из production-бандла
 * даже если в окружении случайно окажется VITE_DEV_AUTH=true.
 */
const DEV_AUTH =
  import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH === "true";

const DEV_ACCOUNTS: {
  role: UserRole;
  label: string;
  telegramId: number;
  firstName: string;
}[] = [
  { role: "buyer", label: "Покупатель", telegramId: 900000001, firstName: "Dev Покупатель" },
  { role: "seller", label: "Продавец", telegramId: 900000002, firstName: "Dev Продавец" },
  { role: "admin", label: "Админ", telegramId: 900000003, firstName: "Dev Админ" },
];

function LoginGate() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const show =
    accountStore.loginPromptOpen &&
    !accountStore.isAuthenticated &&
    isOnWeb() &&
    !location.pathname.startsWith("/admin");

  if (!show) return null;

  const close = () => accountStore.closeLoginPrompt();

  const handleAuth = async (user: TelegramLoginUser) => {
    setError(null);
    try {
      if (mode === "register") {
        await accountStore.registerWithTelegramWidget(user);
        navigate("/role", { replace: true });
      } else {
        await accountStore.loginWithTelegramWidget(user);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (mode === "register") {
          setError("Этот аккаунт уже зарегистрирован. Войдите как обычно.");
          setMode("login");
        } else {
          setError("Аккаунт не найден. Зарегистрируйтесь через Telegram.");
          setMode("register");
        }
      } else {
        setError("Что-то не так с соединением. Попробуйте ещё раз.");
      }
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  const handleDevLogin = async (account: (typeof DEV_ACCOUNTS)[number]) => {
    setError(null);
    try {
      await accountStore.devLogin({
        role: account.role,
        telegramId: account.telegramId,
        firstName: account.firstName,
      });
      navigate("/", { replace: true });
    } catch {
      setError(
        "Dev-вход не сработал. Локальный бэкенд запущен? ALLOW_DEV_AUTH=true?",
      );
    }
  };

  return (
    <div className={styles.gate} role="dialog" aria-modal="true">
      <button
        type="button"
        className={styles.closeBtn}
        onClick={close}
        aria-label="Закрыть"
      >
        <FiX size={22} />
      </button>
      <div className={styles.gateInner}>
        <div className={styles.logo}>A</div>
        <h1 className={styles.title}>Avelon Marketplace</h1>
        <p className={styles.subtitle}>
          {mode === "login"
            ? "Вход через аккаунт Telegram"
            : "Регистрация через Telegram"}
        </p>

        <div className={styles.segment}>
          <button
            className={
              mode === "login" ? styles.segmentActive : styles.segmentItem
            }
            onClick={() => switchMode("login")}
            type="button"
          >
            Войти
          </button>
          <button
            className={
              mode === "register" ? styles.segmentActive : styles.segmentItem
            }
            onClick={() => switchMode("register")}
            type="button"
          >
            Регистрация
          </button>
        </div>

        <div className={styles.widgetBlock}>
          <TelegramLoginWidget onAuth={handleAuth} />
          {accountStore.authLoading && (
            <div className={styles.loadingRow}>
              <span className={styles.spinner} />
              <span>Проверяем аккаунт…</span>
            </div>
          )}
        </div>

        {TG_REGISTER_URL && (
          <a
            className={styles.tgButton}
            href={TG_REGISTER_URL}
            target="_blank"
            rel="noreferrer"
          >
            <FiExternalLink size={15} />
            Открыть в Telegram и зарегистрироваться
          </a>
        )}

        {error && <p className={styles.error}>{error}</p>}

        {mode === "login" && (
          <button
            className={styles.switchLink}
            onClick={() => switchMode("register")}
            type="button"
          >
            Нет аккаунта? Зарегистрироваться
          </button>
        )}
        {mode === "register" && (
          <button
            className={styles.switchLink}
            onClick={() => switchMode("login")}
            type="button"
          >
            Уже есть аккаунт? Войти
          </button>
        )}

        {DEV_AUTH && (
          <div className={styles.devPanel}>
            <span className={styles.devBadge}>DEV</span>
            <div className={styles.devButtons}>
              {DEV_ACCOUNTS.map((account) => (
                <button
                  key={account.role}
                  className={styles.devButton}
                  onClick={() => handleDevLogin(account)}
                  type="button"
                  disabled={accountStore.authLoading}
                >
                  {account.label}
                </button>
              ))}
            </div>
            <p className={styles.devHint}>
              Вход без Telegram для локальной разработки
            </p>
          </div>
        )}

        <p className={styles.hint}>
          Покупки, продажи и заказы — всё в одном месте
        </p>
      </div>
    </div>
  );
}

export default observer(LoginGate);