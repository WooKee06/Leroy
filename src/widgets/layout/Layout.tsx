import { Suspense, useLayoutEffect, type CSSProperties } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Link, useLocation, useOutlet } from 'react-router-dom';
import { TabArea } from '../../app/TabArea';
import BottomNav from './BottomNav/BottomNav';
import BottomActionBar from './BottomActionBar/BottomActionBar';
import PersistentHeader from './PersistentHeader/PersistentHeader';
import ProductQuickView from '@widgets/product/ProductQuickView';
import CheckoutSheet from '@widgets/checkout/CheckoutSheet';
import RouteFallback from '@shared/ui/RouteFallback';
import styles from './Layout.module.scss';

/**
 * Сбрасывает прокрутку до отрисовки новой страницы (useLayoutEffect), чтобы
 * первый кадр уже был вверху и не мигал старым скроллом.
 */
function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export default function Layout() {
  const location = useLocation();
  const outlet = useOutlet();
  // Нижняя навигация — только на корневых вкладках. На странице товара и в
  // корзине своя нижняя панель (BottomActionBar), а на остальных — нет.
  const showBottomNav = ['/', '/discover', '/stores', '/profile'].includes(
    location.pathname,
  );

  // На не-табовых страницах нижней навигации нет, но нужен отступ
  // под iOS home indicator / Telegram safe area, иначе последние кнопки
  // уезжают за нижний край экрана.
  const pageStyle = showBottomNav
    ? undefined
    : ({ '--bottom-nav-space': 'calc(var(--safe-bottom) + 28px)' } as CSSProperties);

  return (
    <div className={styles.layout}>
      <PersistentHeader />
      {/* Таб-страницы: всегда смонтированы (display toggle).
          На таб-роуте показываем TabArea вместо Outlet — страницы
          не размонтируются при свитче → анимации не лагают. */}
      {showBottomNav ? (
        <main className={styles.layoutMain}>
          <ScrollToTop />
          <Suspense fallback={<RouteFallback />}>
            <TabArea />
          </Suspense>
        </main>
      ) : (
        <main
          key={location.pathname}
          className={styles.layoutMain}
          style={pageStyle}
        >
          <ScrollToTop />
          <Suspense fallback={<RouteFallback />}>{outlet}</Suspense>
        </main>
      )}

      <AnimatePresence>
        {showBottomNav && <BottomNav key="bottom-nav" />}
      </AnimatePresence>

      <footer className={styles.desktopFooter}>
        <div className={styles.desktopFooterInner}>
          <div className={styles.desktopFooterBrand}>
            <span className={styles.desktopFooterMark}>A</span>
            <div>
              <div className={styles.desktopFooterName}>Avelon Marketplace</div>
              <div className={styles.desktopFooterNote}>Маркетплейс уникальных товаров</div>
            </div>
          </div>
          <nav className={styles.desktopFooterLinks} aria-label="Ссылки">
            <Link className={styles.desktopFooterLink} to="/offer">Оферта</Link>
            <Link className={styles.desktopFooterLink} to="/requisites">Реквизиты</Link>
            <a className={styles.desktopFooterLink} href="https://t.me/avelon_marketplace_bot" target="_blank" rel="noreferrer">Telegram</a>
          </nav>
        </div>
      </footer>

      <BottomActionBar />
      <ProductQuickView />
      <CheckoutSheet />
    </div>
  );
}
