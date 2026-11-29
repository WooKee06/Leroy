import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { observer } from "mobx-react-lite";
import {
  FiChevronRight,
  FiCreditCard,
  FiFileText,
  FiGlobe,
  FiHeadphones,
  FiInfo,
  FiMapPin,
  FiMoon,
  FiShield,
  FiSun,
  FiUser,
} from "react-icons/fi";
import { accountStore } from "@shared/stores/accountStore";
import { addressStore } from "@shared/stores/addressStore";
import { themeStore } from "@shared/stores/themeStore";
import PageContainer from "@shared/ui/PageContainer";
import Skeleton from "@shared/ui/Skeleton";
import styles from "./SettingsPage.module.scss";

interface RowProps {
  icon: React.ReactNode;
  label: string;
  desc?: React.ReactNode;
  onClick?: () => void;
  trailing?: React.ReactNode;
}

function Row({ icon, label, desc, onClick, trailing }: RowProps) {
  return (
    <div className={styles.row} onClick={onClick}>
      <span className={styles.rowIcon}>{icon}</span>
      <span className={styles.rowMain}>
        <span className={styles.rowLabel}>{label}</span>
        {desc && <span className={styles.rowDesc}>{desc}</span>}
      </span>
      {trailing ?? <FiChevronRight size={18} className={styles.rowChevron} />}
    </div>
  );
}

function addressesLabel(count: number): string {
  if (count === 0) return "нет адресов";
  const mod10 = count % 10;
  const mod100 = count % 100;
  let word = "адресов";
  if (mod10 === 1 && mod100 !== 11) word = "адрес";
  else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = "адреса";
  return `${count} ${word}`;
}

function SettingsPage() {
  const navigate = useNavigate();
  const { isDark } = themeStore;

  useEffect(() => {
    addressStore.load();
  }, []);

  const addressesLoading = addressStore.loading && !addressStore.loaded;

  const logout = () => {
    accountStore.logout();
    navigate("/");
  };

  return (
    <div className={`page-wrapper ${styles.page}`}>
      <PageContainer>
        <h1 className={styles.pageTitle}>Настройки</h1>

        <div className={styles.section}>
          <div className={styles.sectionTitle}>Оформление</div>
          <div className={styles.card}>
            <Row
              icon={isDark ? <FiMoon size={20} /> : <FiSun size={20} />}
              label="Тема"
              desc={isDark ? "Тёмная" : "Светлая"}
              onClick={() => themeStore.toggle()}
              trailing={
                <div className={styles.switch} role="radiogroup" aria-label="Тема">
                  <button
                    className={`${styles.switchOption} ${!isDark ? styles.switchOptionActive : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      themeStore.setTheme("light");
                    }}
                  >
                    <FiSun size={14} /> Светлая
                  </button>
                  <button
                    className={`${styles.switchOption} ${isDark ? styles.switchOptionActive : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      themeStore.setTheme("dark");
                    }}
                  >
                    <FiMoon size={14} /> Тёмная
                  </button>
                </div>
              }
            />
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionTitle}>Аккаунт</div>
          <div className={styles.card}>
            <Row
              icon={<FiUser size={20} />}
              label={accountStore.displayName}
              desc={accountStore.username ? `@${accountStore.username}` : accountStore.roleLabel}
            />
            <Row
              icon={<FiShield size={20} />}
              label="Роль"
              desc={accountStore.roleLabel}
              onClick={() => navigate("/role")}
            />
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionTitle}>Общие</div>
          <div className={styles.card}>
            <Row
              icon={<FiMapPin size={20} />}
              label="Адреса доставки"
              desc={
                addressesLoading ? (
                  <Skeleton width={56} height={12} radius={4} />
                ) : (
                  addressesLabel(addressStore.count)
                )
              }
              onClick={() => navigate("/addresses")}
            />
            <Row
              icon={<FiCreditCard size={20} />}
              label="Способы оплаты"
              desc="Баланс"
              onClick={() => navigate("/payment-methods")}
            />
            <Row icon={<FiGlobe size={20} />} label="Язык" desc="Русский" />
            <Row icon={<FiHeadphones size={20} />} label="Поддержка" desc="Онлайн-чат" />
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionTitle}>Документы</div>
          <div className={styles.card}>
            <Row
              icon={<FiFileText size={20} />}
              label="Публичная оферта"
              desc="Условия покупки и использования сервиса"
              onClick={() => navigate("/offer")}
            />
            <Row
              icon={<FiInfo size={20} />}
              label="Реквизиты"
              desc="ИНН и ОГРНИП продавца"
              onClick={() => navigate("/requisites")}
            />
          </div>
        </div>

        <button className={styles.logout} onClick={logout}>
          Выйти из аккаунта
        </button>
      </PageContainer>
    </div>
  );
}

export default observer(SettingsPage);