import type { ReactNode } from "react";
import styles from "./HeroSection.module.scss";

interface Props {
  children?: ReactNode;
}

export default function HeroSection({ children }: Props) {
  return (
    <div className={styles.heroSection}>
      <p className={styles.heroSectionEyebrow}>Avelon Marketplace</p>
      <h1 className={styles.heroSectionTitle}>
        Маркетплейс уникальных товаров
      </h1>
      <p className={styles.heroSectionSubtitle}>
        Покупайте у проверенных продавцов, отслеживайте заказы и находите новое каждый день.
      </p>
      {children}
    </div>
  );
}
