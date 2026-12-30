import { useId } from "react";
import { m } from "framer-motion";
import { SPRING } from "@shared/lib/motion";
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
 * Сегмент-контрол (LersTech-паттерн): активная пилюля — shared element
 * c layoutId, framer переносит её между кнопками со спрингом.
 * Никакой математики позиций и CSS-переменных — только transform.
 */
export default function Tabs<T extends string>({
  tabs,
  activeTab,
  onChange,
}: Props<T>) {
  // layoutId уникален для каждого экземпляра Tabs на странице.
  const instanceId = useId();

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
            {isActive && (
              <m.span
                layoutId={`tabs-pill-${instanceId}`}
                className={styles.activeIndicator}
                transition={SPRING}
              />
            )}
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
