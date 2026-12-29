import { lazy } from "react";
import { useLocation } from "react-router-dom";

const HomePage = lazy(() => import("@pages/home/HomePage"));
const DiscoverPage = lazy(() => import("@pages/discover/DiscoverPage"));
const StoresPage = lazy(() => import("@pages/stores/StoresPage"));
const ProfilePage = lazy(() => import("@pages/profile/ProfilePage"));

const TAB_PATHS = ["/", "/discover", "/stores", "/profile"];

/**
 * Все 4 таб-страницы монтируются ОДИН РАЗ и живут до конца сессии.
 * Переключение вкладок = CSS display, НЕ React mount/unmount.
 * Таблеточный переход = display:contents (0мс) вместо
 * unmount 500 DOM-элементов + mount 500 новых + layout + paint.
 */
function TabArea() {
  const { pathname } = useLocation();

  const isHome = pathname === "/";
  const isDiscover = pathname.startsWith("/discover");
  const isStores = pathname.startsWith("/stores");
  const isProfile = pathname.startsWith("/profile");

  return (
    <>
      <div
        style={{ display: isHome ? "contents" : "none" }}
        aria-hidden={!isHome}
      >
        <HomePage />
      </div>
      <div
        style={{ display: isDiscover ? "contents" : "none" }}
        aria-hidden={!isDiscover}
      >
        <DiscoverPage />
      </div>
      <div
        style={{ display: isStores ? "contents" : "none" }}
        aria-hidden={!isStores}
      >
        <StoresPage />
      </div>
      <div
        style={{ display: isProfile ? "contents" : "none" }}
        aria-hidden={!isProfile}
      >
        <ProfilePage />
      </div>
    </>
  );
}

export { TabArea, TAB_PATHS };
