import styles from "./Tabs.module.scss";

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
}

interface Props<T extends string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
}

/**
 * Сегмент-контрол без layout-анимаций: активная кнопка просто
 * перекрашивается (фон + цвет иконки/текста) через CSS-транзишен.
 * Раньше пилюля летала между слотами framer'ом (layoutId) — на
 * переключателях вроде «Готов к отправке / На заказ» иконки при
 * перелёте дёргались и пропадали.
 */
export default function Tabs<T extends string>({
  tabs,
  activeTab,
  onChange,
}: Props<T>) {
  return (
    <div
      className={styles.tabs}
      role="tablist"
      style={{ ["--tab-count" as string]: tabs.length }}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            className={isActive ? styles.tabActive : styles.tab}
            onClick={() => onChange(tab.id)}
            type="button"
          >
            {tab.icon && <span className={styles.icon}>{tab.icon}</span>}
            <span className={styles.label}>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={styles.badge}>{tab.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
