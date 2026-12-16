import { useState } from 'react';
import ModalSheet from '@shared/ui/ModalSheet/ModalSheet';
import { observer } from 'mobx-react-lite';
import { FiX } from 'react-icons/fi';
import {
  addressStore,
  LABEL_TEXT,
  type AddressLabel,
  type DeliveryAddress,
} from '@shared/stores/addressStore';
import { CdekPickup, type PickupPoint } from '@widgets/CdekPickup/CdekPickup';
import styles from './AddressFormSheet.module.scss';

const LABELS: AddressLabel[] = ['home', 'work', 'other'];

/** Убирает название города из начала адреса ПВЗ, чтобы не дублировать его. */
function shortAddress(address: string, city?: string): string {
  if (!city) return address;
  const index = address.toLowerCase().indexOf(city.toLowerCase());
  if (index < 0 || index > 12) return address;
  const rest = address
    .slice(index + city.length)
    .replace(/^[\s,]+/, '')
    .trim();
  return rest || address;
}

interface FormState {
  label: AddressLabel;
  recipientName: string;
  phone: string;
  region: string;
  city: string;
  street: string;
  house: string;
  apartment: string;
  entrance: string;
  floor: string;
  intercom: string;
  postalCode: string;
  comment: string;
  isDefault: boolean;
}

const EMPTY: FormState = {
  label: 'home',
  recipientName: '',
  phone: '',
  region: '',
  city: '',
  street: '',
  house: '',
  apartment: '',
  entrance: '',
  floor: '',
  intercom: '',
  postalCode: '',
  comment: '',
  isDefault: false,
};

function fromAddress(a: DeliveryAddress): FormState {
  return {
    label: a.label,
    recipientName: a.recipientName,
    phone: a.phone,
    region: a.region ?? '',
    city: a.city,
    street: a.street,
    house: a.house,
    apartment: a.apartment ?? '',
    entrance: a.entrance ?? '',
    floor: a.floor ?? '',
    intercom: a.intercom ?? '',
    postalCode: a.postalCode ?? '',
    comment: a.comment ?? '',
    isDefault: a.isDefault,
  };
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  inputMode,
  required,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: 'text' | 'tel' | 'numeric';
  required?: boolean;
  error?: boolean;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>
        {label}
        {required && <span className={styles.req}>*</span>}
      </span>
      <input
        className={`${styles.input} ${error ? styles.inputError : ''}`}
        type={type}
        inputMode={inputMode}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

const PICKUP_COMMENT = /^СДЭК,\s*(.*)\s*\(код\s*([^)]+)\)$/;

function pickupFromAddress(a?: DeliveryAddress): PickupPoint | null {
  const match = a?.comment?.match(PICKUP_COMMENT);
  if (!match) return null;
  return {
    name: match[1],
    code: match[2],
    city: a?.city,
    address: a?.street,
  };
}

const RECEIVE_TYPES = [
  { id: 'pickup', label: 'Пункт выдачи / постамат' },
  { id: 'courier', label: 'Курьер до двери' },
] as const;

type ReceiveType = (typeof RECEIVE_TYPES)[number]['id'];

/**
 * Тело формы адреса. Монтируется по ключу editingId на каждое открытие:
 * состояние инициализируется в первом рендере — один рендер на открытие
 * вместо двойного (useLayoutEffect + синхронный сброс).
 */
function AddressForm() {
  const editing = addressStore.editing;
  const editingId = addressStore.editingId;

  const [form, setForm] = useState<FormState>(() =>
    editing ? fromAddress(editing) : EMPTY,
  );
  const [touched, setTouched] = useState(false);
  const [pickupPoint, setPickupPoint] = useState<PickupPoint | null>(() =>
    pickupFromAddress(editing),
  );
  const [receiveType, setReceiveType] = useState<ReceiveType>(() => {
    const point = pickupFromAddress(editing);
    return point ? 'pickup' : editing ? 'courier' : 'pickup';
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const switchReceiveType = (next: ReceiveType) => {
    setReceiveType(next);
    if (next === 'courier') {
      // ПВЗ-комментарий («СДЭК, … (код …)») адресом курьера не является.
      setForm((f) => ({
        ...f,
        comment: f.comment && PICKUP_COMMENT.test(f.comment) ? '' : f.comment,
      }));
      setPickupPoint(null);
    }
  };

  const handlePickup = (point: PickupPoint) => {
    setPickupPoint(point);
    setForm((f) => ({
      ...f,
      city: point.city ?? f.city,
      street: shortAddress(point.address ?? point.name, point.city),
      house: '',
      comment: `СДЭК, ${point.name} (код ${point.code})`,
    }));
  };

  const invalid = {
    recipientName: !form.recipientName.trim(),
    phone: !form.phone.trim(),
    city: !form.city.trim(),
    street: !form.street.trim(),
    // Для курьера нужен точный адрес; для ПВЗ дом не требуется.
    house: receiveType === 'courier' && !form.house.trim(),
  };
  const hasErrors = Object.values(invalid).some(Boolean);

  const submit = async () => {
    setTouched(true);
    if (hasErrors || addressStore.saving) return;
    await addressStore.save({
      label: form.label,
      recipientName: form.recipientName.trim(),
      phone: form.phone.trim(),
      region: form.region.trim() || undefined,
      city: form.city.trim(),
      street: form.street.trim(),
      house: form.house.trim(),
      apartment: form.apartment.trim() || undefined,
      entrance: form.entrance.trim() || undefined,
      floor: form.floor.trim() || undefined,
      intercom: form.intercom.trim() || undefined,
      postalCode: form.postalCode.trim() || undefined,
      comment: form.comment.trim() || undefined,
      isDefault: form.isDefault,
    });
  };

  return (
    <>
            <div className={styles.handle} />
            <button
              className={styles.close}
              onClick={() => addressStore.closeForm()}
              aria-label="Закрыть"
            >
              <FiX size={18} />
            </button>

            <h2 className={styles.title}>
              {editingId ? 'Изменить адрес' : 'Новый адрес'}
            </h2>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>Название</span>
              <div className={styles.chips}>
                {LABELS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    className={styles.chipDisabled}
                    disabled
                  >
                    {LABEL_TEXT[label]}
                  </button>
                ))}
              </div>
              <p className={styles.soonNote}>Скоро откроется</p>
            </div>

            <Field
              label="Получатель"
              value={form.recipientName}
              onChange={(v) => set('recipientName', v)}
              placeholder="Имя и фамилия"
              required
              error={touched && invalid.recipientName}
            />
            <Field
              label="Телефон"
              value={form.phone}
              onChange={(v) => set('phone', v)}
              placeholder="+7 999 000-00-00"
              type="tel"
              inputMode="tel"
              required
              error={touched && invalid.phone}
            />

            <div className={styles.field}>
              <span className={styles.fieldLabel}>
                Способ получения
                <span className={styles.req}>*</span>
              </span>
              <div className={styles.chips}>
                {RECEIVE_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={
                      receiveType === t.id
                        ? styles.chipActive
                        : styles.chip
                    }
                    onClick={() => switchReceiveType(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {receiveType === 'pickup' ? (
              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  Пункт выдачи
                  <span className={styles.req}>*</span>
                </span>
                <CdekPickup onSelect={handlePickup} showSelected={false} />

                {pickupPoint ? (
                  <div className={styles.pickupCard}>
                    <span className={styles.pickupName}>{pickupPoint.name}</span>
                    {(pickupPoint.city || pickupPoint.address) && (
                      <span className={styles.pickupAddress}>
                        {pickupPoint.city && `${pickupPoint.city}, `}
                        {pickupPoint.address}
                      </span>
                    )}
                    <span className={styles.pickupCode}>
                      Код ПВЗ: {pickupPoint.code}
                    </span>
                  </div>
                ) : editingId && form.city && form.street ? (
                  <div className={styles.pickupCard}>
                    <span className={styles.pickupName}>Текущий адрес</span>
                    <span className={styles.pickupAddress}>
                      {form.city}, {form.street}
                    </span>
                  </div>
                ) : null}

                {touched && (invalid.city || invalid.street) && (
                  <p className={styles.fieldError}>Выберите пункт выдачи</p>
                )}
              </div>
            ) : (
              <>
                <Field
                  label="Город"
                  value={form.city}
                  onChange={(v) => set('city', v)}
                  placeholder="Москва"
                  required
                  error={touched && invalid.city}
                />
                <Field
                  label="Улица"
                  value={form.street}
                  onChange={(v) => set('street', v)}
                  placeholder="ул. Тверская"
                  required
                  error={touched && invalid.street}
                />
                <div className={styles.row2}>
                  <Field
                    label="Дом"
                    value={form.house}
                    onChange={(v) => set('house', v)}
                    placeholder="12к1"
                    required
                    error={touched && invalid.house}
                  />
                  <Field
                    label="Квартира"
                    value={form.apartment}
                    onChange={(v) => set('apartment', v)}
                    placeholder="45"
                  />
                </div>
                <div className={styles.row3}>
                  <Field
                    label="Подъезд"
                    value={form.entrance}
                    onChange={(v) => set('entrance', v)}
                    placeholder="3"
                  />
                  <Field
                    label="Этаж"
                    value={form.floor}
                    onChange={(v) => set('floor', v)}
                    placeholder="5"
                  />
                  <Field
                    label="Домофон"
                    value={form.intercom}
                    onChange={(v) => set('intercom', v)}
                    placeholder="45К"
                  />
                </div>
                <Field
                  label="Индекс"
                  value={form.postalCode}
                  onChange={(v) => set('postalCode', v)}
                  placeholder="101000"
                  inputMode="numeric"
                />
                <Field
                  label="Комментарий для курьера"
                  value={form.comment}
                  onChange={(v) => set('comment', v)}
                  placeholder="Код домофона, ориентиры…"
                />
              </>
            )}

            <button
              type="button"
              className={styles.defaultToggle}
              onClick={() => set('isDefault', !form.isDefault)}
            >
              <span
                className={`${styles.checkbox} ${form.isDefault ? styles.checkboxOn : ''}`}
              >
                {form.isDefault && <span className={styles.checkmark}>✓</span>}
              </span>
              <span>Сделать основным адресом</span>
            </button>

            {touched && hasErrors && (
              <p className={styles.error}>
                {receiveType === 'courier'
                  ? 'Укажите получателя, телефон, город, улицу и дом.'
                  : 'Укажите получателя, телефон и пункт выдачи.'}
              </p>
            )}

            {addressStore.error && (
              <p className={styles.error}>{addressStore.error}</p>
            )}

            <button
              className={styles.submitBtn}
              onClick={submit}
              disabled={addressStore.saving}
            >
              {addressStore.saving
                ? 'Сохранение…'
                : editingId
                  ? 'Сохранить'
                  : 'Добавить адрес'}
            </button>
    </>
  );
}

const AddressFormObserved = observer(AddressForm);

function AddressFormSheet() {
  return (
    <ModalSheet
      open={addressStore.formOpen}
      onClose={() => addressStore.closeForm()}
      ariaLabel={addressStore.editingId ? 'Редактирование адреса' : 'Новый адрес'}
      className={styles.sheet}
      zIndex={100}
    >
      {addressStore.formOpen && (
        <AddressFormObserved key={addressStore.editingId ?? 'new'} />
      )}
    </ModalSheet>
  );
}

export default observer(AddressFormSheet);
