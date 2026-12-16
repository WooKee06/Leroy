import ModalSheet from "@shared/ui/ModalSheet/ModalSheet";
import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiMapPin,
  FiPlus,
  FiX,
} from "react-icons/fi";
import { checkoutStore } from "@shared/stores/checkoutStore";
import { cartStore } from "@shared/stores/cartStore";
import { accountStore } from "@shared/stores/accountStore";
import { addressStore } from "@shared/stores/addressStore";
import { deliveryStore } from "@shared/stores/deliveryStore";
import {
  DELIVERY_KIND_LABELS,
  formatDeliveryAmount,
  formatDeliveryEta,
} from "@shared/lib/delivery";
import styles from "./CheckoutSheet.module.scss";
import { useCallback, useEffect, useState } from "react";
import { CdekPickup, type PickupPoint } from "../CdekPickup/CdekPickup";
import { acceptOffer, isOfferAcceptedByBuyer } from "@shared/lib/offer";
import { leroyApi } from "@shared/api/leroyApi";
import { formatAddress } from "@shared/lib/address";
import type { DeliveryAddress } from "@shared/stores/addressStore";

const PAYMENT_METHODS = [
  { id: "balance", label: "Официальный баланс", available: true },
  { id: "stars", label: "Telegram Stars", available: false },
];

function CheckoutContent() {
  const navigate = useNavigate();
  const [offerAccepted, setOfferAccepted] = useState(() =>
    isOfferAcceptedByBuyer(),
  );
  // Другие способы доставки по умолчанию скрыты: показываем выбранный,
  // остальное — за компактной кнопкой.
  const [expandedSellers, setExpandedSellers] = useState<
    Record<string, boolean>
  >({});

  const handleOfferAccept = useCallback(() => {
    setOfferAccepted(true);
    void acceptOffer(leroyApi.acceptOffer);
  }, []);

  const handleSelect = useCallback((point: PickupPoint) => {
    deliveryStore.selectPoint({
      code: point.code,
      name: point.name,
      address: point.address,
      city: point.city,
      cityCode: point.cityCode,
      type: point.type,
    });
  }, []);

  const handleCityChange = useCallback(
    (city: { code: number; city: string }) => {
      deliveryStore.setCity(city.city, city.code);
    },
    [],
  );

  useEffect(() => {
    if (!deliveryStore.isExpired) return;
    // Defer network work so the sheet open animation stays smooth.
    const t = window.setTimeout(() => {
      void deliveryStore.loadQuote(true);
    }, 260);
    return () => window.clearTimeout(t);
  }, [deliveryStore.isExpired, deliveryStore.quote?.expiresAt]);

  const close = () => checkoutStore.close();

  const goToShop = () => {
    close();
    navigate("/");
  };

  return (
    <>
            <div className={styles.handle} />
            <button
              className={styles.close}
              onClick={close}
              aria-label="Закрыть"
            >
              <FiX size={18} />
            </button>

            {checkoutStore.step === "success" && checkoutStore.order ? (
              <div className={styles.success}>
                <div className={styles.successIcon}>
                  <FiCheck size={26} />
                </div>
                <h2 className={styles.title}>Заказ оплачен</h2>
                <p className={styles.successText}>
                  Заказ №{checkoutStore.order.orderNumber} на сумму{" "}
                  {checkoutStore.order.total.toLocaleString("ru-RU")} ₽ успешно
                  оплачен. Продавцы уже обрабатывают его.
                </p>
                <button className={styles.submitBtn} onClick={goToShop}>
                  К покупкам
                  <FiArrowRight size={16} />
                </button>
              </div>
            ) : checkoutStore.step === "processing" ? (
              <div className={styles.processing}>
                <div className={styles.spinner} />
                <h2 className={styles.title}>Оформляем заказ</h2>
                <p className={styles.processingText}>
                  Создаём заказ и готовим платёж… это займёт пару секунд
                </p>
              </div>
            ) : (
              <div className={styles.form}>
                <h2 className={styles.title}>Оформление заказа</h2>

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Способ доставки</span>
                  {deliveryStore.loading && !deliveryStore.quote && (
                    <p className={styles.deliveryHint}>Рассчитываем доставку…</p>
                  )}
                  <div className={styles.deliverySellers}>
                    {deliveryStore.sellers.map((seller) => {
                      const selected = deliveryStore.selectedOptionFor(seller.storeId);
                      return (
                        <div key={seller.storeId} className={styles.deliverySeller}>
                          {deliveryStore.sellers.length > 1 && (
                            <div className={styles.deliverySellerHead}>
                              <span className={styles.deliverySellerName}>{seller.storeName}</span>
                              <span className={styles.deliverySellerMeta}>
                                {seller.senderSource === "store"
                                  ? "Отправляет магазин"
                                  : "Отправляет площадка"}
                              </span>
                            </div>
                          )}
                          <div className={styles.deliveryOptions}>
                            {seller.unconfigured ? (
                              <p className={styles.deliveryWarn}>
                                Продавец ещё не настроил доставку СДЭК —
                                оформить заказ пока нельзя.
                              </p>
                            ) : (() => {
                              const expanded =
                                expandedSellers[seller.storeId] === true;
                              // По умолчанию — только выбранный способ,
                              // остальные за кнопкой «Ещё N способа(ов)».
                              const visible = expanded
                                ? seller.options
                                : seller.options.filter(
                                    (o) => o.id === selected?.id,
                                  );
                              const hiddenCount =
                                seller.options.length - visible.length;
                              return (
                                <>
                                  {visible.map((option) => {
                                    const active = selected?.id === option.id;
                                    return (
                                      <button
                                        key={option.id}
                                        type="button"
                                        className={
                                          active
                                            ? styles.deliveryOptionActive
                                            : styles.deliveryOption
                                        }
                                        onClick={() =>
                                          deliveryStore.selectOption(
                                            seller.storeId,
                                            option,
                                          )
                                        }
                                      >
                                        <span className={styles.deliveryOptionMain}>
                                          <span className={styles.deliveryOptionTitle}>
                                            {option.title ?? DELIVERY_KIND_LABELS[option.kind]}
                                          </span>
                                          <span className={styles.deliveryOptionEta}>
                                            {formatDeliveryEta(option)}
                                          </span>
                                        </span>
                                        <span className={styles.deliveryOptionPrice}>
                                          {option.price === 0
                                            ? "Бесплатно"
                                            : formatDeliveryAmount(option.price, option.currency)}
                                        </span>
                                      </button>
                                    );
                                  })}
                                  {hiddenCount > 0 && (
                                    <button
                                      type="button"
                                      className={styles.deliveryMoreBtn}
                                      onClick={() =>
                                        setExpandedSellers((prev) => ({
                                          ...prev,
                                          [seller.storeId]: true,
                                        }))
                                      }
                                    >
                                      {expanded ? null : `Ещё ${hiddenCount} ${
                                        hiddenCount === 1
                                          ? "способ"
                                          : hiddenCount < 5
                                            ? "способа"
                                            : "способов"
                                      }`}
                                      <FiChevronDown size={14} />
                                    </button>
                                  )}
                                  {expanded && (
                                    <button
                                      type="button"
                                      className={styles.deliveryMoreBtn}
                                      onClick={() =>
                                        setExpandedSellers((prev) => ({
                                          ...prev,
                                          [seller.storeId]: false,
                                        }))
                                      }
                                    >
                                      Свернуть
                                      <FiChevronUp size={14} />
                                    </button>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                          {!seller.unconfigured && seller.fallback && (
                            <p className={styles.deliveryWarn}>
                              Предварительная цена: СДЭК временно недоступен.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {deliveryStore.loading && deliveryStore.quote && (
                    <p className={styles.deliveryHint}>Обновляем расчёт…</p>
                  )}
                  {!deliveryStore.loading && deliveryStore.error && (
                    <p className={styles.deliveryWarn}>
                      Не удалось рассчитать доставку: {deliveryStore.error}
                    </p>
                  )}
                  {!deliveryStore.loading &&
                    !deliveryStore.error &&
                    deliveryStore.quote?.fallback && (
                      <p className={styles.deliveryWarn}>
                        СДЭК временно недоступен. Цена доставки
                        предварительная.
                      </p>
                    )}
                  {deliveryStore.isExpired && (
                    <p className={styles.deliveryWarn}>Расчёт устарел, обновляем…</p>
                  )}
                </div>

                {deliveryStore.needsPoint && (
                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>Пункт выдачи / постамат</span>
                    <CdekPickup
                      onSelect={handleSelect}
                      onCityChange={handleCityChange}
                    />
                  </div>
                )}

                {deliveryStore.needsPoint && (
                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>Адрес пункта</span>
                    <div className={styles.inputWrap}>
                      <FiMapPin size={16} className={styles.inputIcon} />
                      <input
                        className={styles.input}
                        placeholder="Выберите пункт выдачи выше"
                        value={deliveryStore.pointAddress}
                        readOnly
                      />
                    </div>
                  </div>
                )}

                <AddressSelector />

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Оплата</span>
                  <div className={styles.chips}>
                    {PAYMENT_METHODS.map((p) => (
                      <div key={p.id} className={styles.chipWrap}>
                        {!p.available && (
                          <span className={styles.soon}>скоро</span>
                        )}
                        <button
                          type="button"
                          disabled={!p.available}
                          className={
                            checkoutStore.paymentMethod === p.id && p.available
                              ? styles.chipActive
                              : styles.chip
                          }
                          onClick={() => {
                            if (p.available) {
                              checkoutStore.paymentMethod = p.id;
                            }
                          }}
                        >
                          {p.label}
                        </button>
                      </div>
                    ))}
                  </div>
                  {checkoutStore.paymentMethod === "balance" && (
                    <p className={styles.payHint}>
                      Доступно на балансе:{" "}
                      {accountStore.balance.toLocaleString("ru-RU")} ₽
                    </p>
                  )}
                  <p className={styles.payHint}>
                    Заказы оплачиваются только с баланса. Пополнить баланс можно
                    через ЮKassa.
                  </p>
                  <label className={styles.offerRow}>
                    <input
                      type="checkbox"
                      checked={offerAccepted}
                      onChange={(e) => {
                        if (e.target.checked) handleOfferAccept();
                        else setOfferAccepted(false);
                      }}
                    />
                    <span>
                      С условиями{" "}
                      <a href="/oferta" target="_blank" rel="noreferrer">
                        публичной оферты № 1 от 14.12.2026
                      </a>{" "}
                      ознакомлен и согласен
                    </span>
                  </label>
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    onClick={() => {
                      close();
                      navigate("/balance");
                    }}
                  >
                    Пополнить баланс
                    <FiArrowRight size={16} />
                  </button>
                </label>

                <div className={styles.summary}>
                  <div className={styles.summaryRow}>
                    <span>Товары</span>
                    <span>{cartStore.subtotal.toLocaleString("ru-RU")} ₽</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>Доставка</span>
                    <span>
                      {checkoutStore.deliveryPrice === 0
                        ? "Бесплатно"
                        : formatDeliveryAmount(checkoutStore.deliveryPrice)}
                      {deliveryStore.isFallback && !checkoutStore.order && (
                        <span className={styles.summaryEstimate}>
                          {" "}
                          · предварительно
                        </span>
                      )}
                    </span>
                  </div>
                  <div
                    className={`${styles.summaryRow} ${styles.summaryTotal}`}
                  >
                    <span>Итого</span>
                    <span>{checkoutStore.total.toLocaleString("ru-RU")} ₽</span>
                  </div>
                </div>

                {checkoutStore.error && (
                  <p className={styles.error}>{checkoutStore.error}</p>
                )}

                <button
                  className={styles.submitBtn}
                  disabled={
                    !offerAccepted ||
                    (deliveryStore.sellers.length > 0 &&
                      !deliveryStore.isSelectionComplete)
                  }
                  onClick={() => void checkoutStore.submit()}
                >
                  Оформить и оплатить
                  <FiArrowRight size={16} />
                </button>
              </div>
            )}
    </>
  );
}

const ObservedCheckoutContent = observer(CheckoutContent);

function AddressCard({ address, active, onClick }: {
  address: DeliveryAddress;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={active ? styles.addressOptionActive : styles.addressOption}
      onClick={onClick}
    >
      <span className={styles.addressOptionRadio}>
        {active && <span className={styles.addressOptionDot} />}
      </span>
      <span className={styles.addressOptionText}>{formatAddress(address)}</span>
    </button>
  );
}

const AddressSelector = observer(function AddressSelector() {
  const navigate = useNavigate();
  const addresses = addressStore.addresses;
  const selected = checkoutStore.selectedAddress;
  const [expanded, setExpanded] = useState(false);

  if (addresses.length === 0) {
    return (
      <div className={styles.field}>
        <span className={styles.fieldLabel}>Адрес доставки</span>
        <div className={styles.addressEmpty}>
          <FiMapPin size={18} />
          <span>
            {addressStore.loading ? "Загрузка адресов…" : "Адрес не выбран"}
          </span>
        </div>
        {!addressStore.loading && (
          <button
            type="button"
            className={styles.ghostBtn}
            onClick={() => {
              navigate("/addresses");
            }}
          >
            <FiPlus size={16} /> Добавить адрес
          </button>
        )}
      </div>
    );
  }

  if (addresses.length === 1) {
    return (
      <div className={styles.field}>
        <span className={styles.fieldLabel}>Адрес доставки</span>
        <AddressCard address={addresses[0]!} active />
      </div>
    );
  }

  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>Адрес доставки</span>
      <button
        type="button"
        className={styles.addressToggle}
        onClick={() => setExpanded((v) => !v)}
      >
        <span className={styles.addressToggleText}>
          {selected ? formatAddress(selected) : "Выберите адрес"}
        </span>
        <FiChevronDown
          size={16}
          className={expanded ? styles.addressToggleIconOpen : styles.addressToggleIcon}
        />
      </button>
      {expanded && (
        <div className={styles.addressOptions}>
          {addresses.map((address) => (
            <AddressCard
              key={address.id}
              address={address}
              active={address.id === selected?.id}
              onClick={() => {
                checkoutStore.selectAddress(address.id);
                setExpanded(false);
                if (address.city) {
                  deliveryStore.setCity(address.city);
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
});

function CheckoutSheet() {
  const open = checkoutStore.open;
  const close = () => checkoutStore.close();

  return (
    <ModalSheet
      open={open}
      onClose={close}
      ariaLabel="Оформление заказа"
      className={styles.sheet}
      zIndex={100}
    >
      {open && <ObservedCheckoutContent />}
    </ModalSheet>
  );
}

export default observer(CheckoutSheet);
