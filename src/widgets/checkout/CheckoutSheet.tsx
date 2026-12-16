import ModalSheet from "@shared/ui/ModalSheet/ModalSheet";
import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiCheck,
  FiChevronDown,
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
import { fetchCdekCities } from "@shared/api/cdekApi";
import { acceptOffer, isOfferAcceptedByBuyer } from "@shared/lib/offer";
import { leroyApi } from "@shared/api/leroyApi";
import { formatAddress } from "@shared/lib/address";
import type { DeliveryAddress } from "@shared/stores/addressStore";

const PAYMENT_METHODS = [
  { id: "balance", label: "Официальный баланс", available: true },
  { id: "stars", label: "Telegram Stars", available: false },
];

/** Сохранённый адрес ПВЗ: комментарий вида «СДЭК, {название} (код {X})». */
const PVZ_COMMENT = /^СДЭК,\s*(.*)\s*\(код\s*([^)]+)\)$/;

function pickupFromAddress(a?: DeliveryAddress | null): PickupPoint | null {
  const match = a?.comment?.match(PVZ_COMMENT);
  if (!match) return null;
  return {
    name: match[1],
    code: match[2],
    city: a?.city,
    address: a?.street,
  };
}

/** Код города СДЭК по названию — для расчёта доставки по сохранённому адресу. */
async function resolveCityCode(city: string): Promise<number | null> {
  const trimmed = city.trim();
  if (!trimmed) return null;
  try {
    const results = await fetchCdekCities(trimmed, 10);
    const lower = trimmed.toLowerCase();
    const exact = results.filter((c) => c.name.toLowerCase() === lower);
    const best =
      exact.find((c) => c.countryCode === "RU") ??
      exact[0] ??
      results.find((c) => c.countryCode === "RU") ??
      results[0];
    return best?.code ?? null;
  } catch {
    return null;
  }
}

/**
 * Подставляет сохранённый адрес в расчёт доставки: адрес-ПВЗ задаёт пункт
 * выдачи сразу (без повторного выбора в пикере), адрес курьера — город.
 */
async function applyAddressToDelivery(
  address: DeliveryAddress,
): Promise<void> {
  const point = pickupFromAddress(address);
  const cityCode = await resolveCityCode(address.city);
  if (point) {
    deliveryStore.selectPoint({
      code: point.code,
      name: point.name,
      address: point.address,
      city: address.city,
      cityCode: cityCode ?? undefined,
      type: point.type,
    });
  } else if (cityCode !== null) {
    deliveryStore.setCity(address.city, cityCode);
  }
}

function CheckoutContent() {
  const navigate = useNavigate();
  const [offerAccepted, setOfferAccepted] = useState(() =>
    isOfferAcceptedByBuyer(),
  );

  const handleOfferAccept = useCallback(() => {
    setOfferAccepted(true);
    void acceptOffer(leroyApi.acceptOffer);
  }, []);

  // Уже сохранённый пункт выдачи подставляем сразу: человек выбирал его
  // раньше — не заставляем выбирать заново.
  const addresses = addressStore.addresses;
  useEffect(() => {
    if (!checkoutStore.open || deliveryStore.selectedPoint) return;
    const pvzAddresses = addresses.filter((a) => pickupFromAddress(a));
    if (pvzAddresses.length === 0) return;
    const saved = pvzAddresses.find((a) => a.isDefault) ?? pvzAddresses[0];
    void applyAddressToDelivery(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutStore.open, addresses.length, deliveryStore.selectedPoint?.code]);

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
                            ) : (
                              seller.options.map((option) => {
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
                              })
                            )}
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
                      showSelected
                      initialPoint={
                        deliveryStore.selectedPoint
                          ? {
                              code: deliveryStore.selectedPoint.code,
                              name: deliveryStore.selectedPoint.name,
                              address: deliveryStore.selectedPoint.address,
                              city: deliveryStore.selectedPoint.city,
                              cityCode: deliveryStore.selectedPoint.cityCode,
                              type: deliveryStore.selectedPoint.type,
                            }
                          : null
                      }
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
                void applyAddressToDelivery(address);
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
