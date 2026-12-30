import { useEffect, useState, type ReactNode } from "react";
import { observer } from "mobx-react-lite";
import { AnimatePresence, m } from "framer-motion";
import { accountStore } from "@shared/stores/accountStore";
import { catalogStore } from "@shared/stores/catalogStore";
import styles from "./BootSplash.module.scss";

/** Минимальное время сплэша: не даём ему «мигнуть» на былом интернете. */
const MIN_SPLASH_MS = 350;

/** Максимум ожидания данных: не держим приложение hostage при медленном API. */
const MAX_WAIT_MS = 3000;

/**
 * Бут-гейт (LersTech-паттерн AppBootstrap): приложение монтируется и
 * грузит данные ПОД сплэшем, а не волнами скелетонов поверх пустоты.
 * Сплэш уходит одним плавным fade, когда готов аккаунт и каталог
 * (или по таймауту — тогда скелетоны остаются внутри, как раньше).
 */
function BootSplash({ children }: { children: ReactNode }) {
  const [minPassed, setMinPassed] = useState(false);
  const [forceReady, setForceReady] = useState(false);

  // Каталог нужен первой странице почти всегда — начинаем грузить сразу,
  // не дожидаясь монтирования HomePage.
  useEffect(() => {
    void catalogStore.load();
  }, []);

  useEffect(() => {
    const min = window.setTimeout(() => setMinPassed(true), MIN_SPLASH_MS);
    const max = window.setTimeout(() => setForceReady(true), MAX_WAIT_MS);
    return () => {
      window.clearTimeout(min);
      window.clearTimeout(max);
    };
  }, []);

  const dataReady = accountStore.initialized && catalogStore.loaded;
  const ready = minPassed && (dataReady || forceReady);

  return (
    <>
      {children}
      <AnimatePresence>
        {!ready && (
          <m.div
            key="boot-splash"
            className={styles.screen}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
          >
            <span className={styles.brand}>
              <span className={styles.logo}>A</span>
              <span className={styles.word}>
                Avelon<span className={styles.wordAccent}>Marketplace</span>
              </span>
            </span>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default observer(BootSplash);
