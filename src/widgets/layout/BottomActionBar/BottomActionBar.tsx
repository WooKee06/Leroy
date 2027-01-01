import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, m } from "framer-motion";
import { observer } from "mobx-react-lite";
import {
  FiArrowLeft,
  FiBell,
  FiBellOff,
  FiCheck,
  FiMinus,
  FiPlus,
  FiShoppingBag,
  FiShoppingCart,
} from "react-icons/fi";
import { productBarStore } from "@shared/stores/productBarStore";
import { checkoutStore } from "@shared/stores/checkoutStore";
import styles from "./BottomActionBar.module.scss";

function resolveShape(pathname: string): { left: string; right: string } {
  if (pathname.startsWith("/product/")) return { left: "qty", right: "cart" };
  if (pathname === "/cart") return { left: "back", right: "order" };
  return { left: "", right: "" };
}

function BottomActionBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const shape = resolveShape(location.pathname);

  const show = shape.left !== "" || shape.right !== "";

  // Нет в наличии: вместо степпера и корзины — подписка на поступление.
  const outOfStock = shape.right === "cart" && productBarStore.outOfStock;

  const renderLeft = () => {
    if (shape.left === "qty") {
      if (outOfStock) return null;
      return (
        <div className={styles.qty}>
          <button
            className={styles.qtyBtn}
            onClick={() => productBarStore.dec()}
            aria-label="Меньше"
          >
            <FiMinus size={16} />
          </button>
          <span className={styles.qtyValue}>{productBarStore.qty}</span>
          <button
            className={styles.qtyBtn}
            onClick={() => productBarStore.inc()}
            aria-label="Больше"
          >
            <FiPlus size={16} />
          </button>
        </div>
      );
    }
    if (shape.left === "back") {
      return (
        <button
          className={styles.iconBtn}
          onClick={() => navigate(-1)}
          aria-label="Назад"
        >
          <FiArrowLeft size={20} />
        </button>
      );
    }
    return null;
  };

  const renderRight = () => {
    if (shape.right === "cart") {
      if (outOfStock) {
        const subscribed = productBarStore.restockSubscribed;
        return (
          <button
            className={subscribed ? styles.notifyBtnDone : styles.notifyBtn}
            onClick={() => productBarStore.toggleRestock()}
            disabled={productBarStore.restockLoading}
            aria-label={
              subscribed
                ? "Отменить уведомление о поступлении товара"
                : "Сообщить о поступлении товара"
            }
          >
            <span key={subscribed ? "done" : "idle"} className={styles.cartIcon}>
              {subscribed ? <FiBellOff size={16} /> : <FiBell size={16} />}
            </span>
            {productBarStore.restockLoading
              ? "Подписка…"
              : subscribed
                ? "Отменить уведомление"
                : "Сообщить о поступлении"}
          </button>
        );
      }
      const inCart = productBarStore.inCart;
      return (
        <button
          className={`${styles.cartBtn} ${inCart ? styles.cartBtnActive : ""}`}
          onClick={() => productBarStore.toggleCart()}
          aria-label={inCart ? "В корзине" : "В корзину"}
        >
          <span key={inCart ? "added" : "add"} className={styles.cartIcon}>
            {inCart ? <FiCheck size={22} /> : <FiShoppingCart size={22} />}
          </span>
        </button>
      );
    }
    if (shape.right === "order") {
      return (
        <button
          className={styles.orderBtn}
          onClick={() => checkoutStore.show()}
          aria-label="Оформить заказ"
        >
          <FiShoppingBag size={18} />
          Оформить
        </button>
      );
    }
    return null;
  };

  return (
    <AnimatePresence>
      {show && (
        <m.div
          className={`${styles.bar} ${outOfStock ? styles.barNotify : ""}`}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Нет в наличии: левого слота нет вообще — иначе пустой div
              добавляет лишний gap слева от цены. */}
          {!outOfStock && (
            <div className={styles.left}>
              <div key={shape.left || "empty"} className={styles.slot}>
                {renderLeft()}
              </div>
            </div>
          )}

          <div className={styles.center}>
            {shape.left === "qty" && (
              <span className={styles.totalLabel}>
                {productBarStore.totalLabel} ₽
              </span>
            )}
          </div>

          <div className={styles.right}>
            <div key={shape.right || "empty"} className={styles.slot}>
              {renderRight()}
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

export default observer(BottomActionBar);
