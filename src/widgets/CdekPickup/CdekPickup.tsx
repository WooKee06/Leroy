import { useCallback, useEffect, useMemo, useState } from "react";
import { FiChevronLeft, FiMapPin, FiSearch, FiX } from "react-icons/fi";
import { useDebounce } from "@shared/lib/hooks/useDebounce";
import {
  getOffices,
  searchCities,
  type CdekCity,
  type CdekOffice,
} from "@shared/api/cdekApi";
import ModalSheet from "@shared/ui/ModalSheet/ModalSheet";
import styles from "./CdekPickup.module.scss";

export interface PickupPoint {
  code: string;
  name: string;
  address?: string;
  city?: string;
  /** CDEK location code — needed for server-side delivery quotes. */
  cityCode?: number;
  type?: "PVZ" | "POSTAMAT";
}

interface Props {
  onSelect: (point: PickupPoint) => void;
  /** Fires as soon as a city is chosen, even before a pickup point. */
  onCityChange?: (city: CdekCity) => void;
  /** Показывать карточку выбранного пункта под кнопкой. */
  showSelected?: boolean;
  /** Уже выбранный/сохранённый пункт — показывается сразу («Изменить…»). */
  initialPoint?: PickupPoint | null;
}

const DELIVERY_TYPES = [
  { id: "ALL" as const, label: "Все" },
  { id: "PVZ" as const, label: "ПВЗ" },
  { id: "POSTAMAT" as const, label: "Постаматы" },
];

const autoFocusOnDesktop =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: fine)").matches;

export function CdekPickup({
  onSelect,
  onCityChange,
  showSelected = true,
  initialPoint = null,
}: Props) {
  const [open, setOpen] = useState(false);
  const [selectedPoint, setSelectedPoint] =
    useState<PickupPoint | null>(initialPoint);

  // Сохранённый пункт мог подставиться после монтирования.
  useEffect(() => {
    setSelectedPoint(initialPoint);
  }, [initialPoint?.code]);

  const handleSelect = useCallback(
    (point: PickupPoint) => {
      setSelectedPoint(point);
      onSelect(point);
      setOpen(false);
    },
    [onSelect],
  );

  return (
    <div className={styles.container}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen(true)}
      >
        {selectedPoint ? "Изменить пункт выдачи" : "Выбрать пункт СДЭК"}
      </button>

      {showSelected && selectedPoint && (
        <div className={styles.selected}>
          <strong>{selectedPoint.name}</strong>
          <p>
            {selectedPoint.city && `${selectedPoint.city}, `}
            {selectedPoint.address}
          </p>
          <small>Код ПВЗ: {selectedPoint.code}</small>
        </div>
      )}

      <CdekPicker
        open={open}
        onClose={() => setOpen(false)}
        onSelect={handleSelect}
        onCityChange={onCityChange}
      />
    </div>
  );
}

interface PickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (point: PickupPoint) => void;
  onCityChange?: (city: CdekCity) => void;
}

function CdekPicker({ open, onClose, onSelect, onCityChange }: PickerProps) {
  const [query, setQuery] = useState("");
  const [cities, setCities] = useState<CdekCity[]>([]);
  const [selectedCity, setSelectedCity] = useState<CdekCity | null>(null);
  const [offices, setOffices] = useState<CdekOffice[]>([]);
  const [type, setType] = useState<"ALL" | "PVZ" | "POSTAMAT">("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [officeReloadKey, setOfficeReloadKey] = useState(0);
  // Хвост запроса после города («тверская 12») — фильтр пунктов по адресу.
  const [addressTokens, setAddressTokens] = useState<string[]>([]);

  const debouncedQuery = useDebounce(query, 350);

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setCities([]);
      setError("");
      setLoading(false);
    }
  }, []);

  const retry = useCallback(() => {
    setError("");
    setReloadKey((key) => key + 1);
  }, []);

  const retryOffices = useCallback(() => {
    setError("");
    setOfficeReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!open) {
      setLoading(false);
      return;
    }

    // Город выбран, и пользователь продолжает печатать улицу/дом —
    // ввод НЕ трогаем, экран НЕ переключаем: только обновляем фильтр.
    if (selectedCity) {
      const lower = trimmed.toLowerCase();
      const cityName = selectedCity.city.toLowerCase();
      if (lower.startsWith(cityName)) {
        const tail = lower
          .slice(cityName.length)
          .split(/[\s,]+/)
          .filter(Boolean);
        setAddressTokens(tail);
        return;
      }
      // Город стёрли/изменили — возвращаемся к подсказкам городов.
      setSelectedCity(null);
      setOffices([]);
      setAddressTokens([]);
    }

    if (trimmed.length < 2) {
      setCities([]);
      setError("");
      setLoading(false);
      return;
    }

    const tokens = trimmed
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean);

    let alive = true;
    setLoading(true);
    setError("");

    // Умный поиск: «москва тверская 12» → город = «москва», адрес = «тверская 12».
    // ВАЖНО: после распознавания ввод не перезаписываем — инпут
    // остаётся на экране, пользователь продолжает печатать адрес.
    (async () => {
      for (let i = 1; i < tokens.length; i++) {
        const prefix = tokens.slice(0, i).join(" ");
        try {
          const results = await searchCities(prefix);
          if (!alive) return;
          const exact = results.filter(
            (c) => c.city.toLowerCase() === prefix,
          );
          if (exact.length > 0) {
            const city = exact.find((c) => c.country_code === "RU") ?? exact[0];
            const rest = tokens.slice(i);
            onCityChange?.(city);
            setSelectedCity(city);
            setAddressTokens(rest);
            setCities([]);
            setLoading(false);
            return;
          }
        } catch {
          // попробуем более длинный префикс
        }
      }

      // Город не распознан — обычные подсказки городов по всему запросу.
      try {
        const result = await searchCities(trimmed);
        if (!alive) return;
        setCities(result);
      } catch (e) {
        if (alive) {
          setCities([]);
          setError(
            e instanceof Error ? e.message : "Не удалось найти город",
          );
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [open, selectedCity, debouncedQuery, reloadKey]);

  useEffect(() => {
    if (!open) {
      setLoading(false);
      return;
    }
    if (!selectedCity) {
      setOffices([]);
      return;
    }

    let alive = true;
    setLoading(true);
    setError("");
    getOffices(selectedCity.code, type)
      .then((result) => {
        if (alive) setOffices(result);
      })
      .catch((e) => {
        if (alive) {
          setError(
            e instanceof Error
              ? e.message
              : "Не удалось загрузить пункты выдачи",
          );
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [open, selectedCity, type, officeReloadKey]);

  const title = useMemo(
    () => (selectedCity ? selectedCity.city : "Выбор города"),
    [selectedCity],
  );

  return (
    <ModalSheet open={open} onClose={onClose} ariaLabel="Пункты выдачи СДЭК" className={styles.sheet} zIndex={110}>
        <div className={styles.handle} />
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label="Закрыть"
        >
          <FiX size={18} />
        </button>

        <div className={styles.header}>
          {selectedCity && (
            <button
              type="button"
              className={styles.back}
              onClick={() => {
                setSelectedCity(null);
                setAddressTokens([]);
                setOffices([]);
                setError("");
              }}
              aria-label="Назад"
            >
              <FiChevronLeft size={20} />
            </button>
          )}
          <h2 className={styles.title}>{title}</h2>
        </div>

        {/* Строка поиска живёт всегда: печатаем адрес целиком,
            результат обновляется под ней, ввод никуда не пропадает. */}
        <div className={styles.searchWrap}>
          <FiSearch size={16} className={styles.searchIcon} />
          <input
            className={styles.search}
            type="text"
            placeholder="Город, улица или пункт выдачи"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            autoFocus={autoFocusOnDesktop}
          />
        </div>

        {query.trim().length === 0 && (
          <p className={styles.emptyHint}>
            Можно сразу ввести адрес: «Москва, ул. Тверская 12» — покажем
            пункты рядом
          </p>
        )}
        {query.trim().length > 0 && query.trim().length < 2 && (
          <p className={styles.empty}>Введите минимум 2 символа</p>
        )}
        {loading && <div className={styles.spinner} />}
        {error && (
          <div className={styles.errorBox}>
            <p className={styles.error}>{error}</p>
            <button
              type="button"
              className={styles.retry}
              onClick={selectedCity ? retryOffices : retry}
            >
              Повторить
            </button>
          </div>
        )}

        {!selectedCity ? (
          <CityHints
            cities={cities}
            hasQuery={query.trim().length >= 2}
            loading={loading}
            onSelectCity={(city) => {
              onCityChange?.(city);
              setSelectedCity(city);
              setAddressTokens([]);
              setCities([]);
              setError("");
            }}
          />
        ) : (
          <OfficeList
            offices={offices}
            city={selectedCity}
            filterTokens={addressTokens}
            onClearFilter={() => setAddressTokens([])}
            type={type}
            onChangeType={setType}
            loading={loading}
            error={error}
            onRetry={retryOffices}
            onSelect={onSelect}
          />
        )}
    </ModalSheet>
  );
}

interface CityHintsProps {
  cities: CdekCity[];
  hasQuery: boolean;
  loading: boolean;
  onSelectCity: (city: CdekCity) => void;
}

/** Подпись страны в подсказке (только для нероссийских — иначе шум). */
const COUNTRY_LABELS: Record<string, string> = {
  PL: "Польша",
  TJ: "Таджикистан",
  KZ: "Казахстан",
  BY: "Беларусь",
  KG: "Киргизия",
  UZ: "Узбекистан",
  AM: "Армения",
  GE: "Грузия",
  AZ: "Азербайджан",
  UA: "Украина",
  TR: "Турция",
  DE: "Германия",
};

/** Сначала Россия, затем остальные страны — в том порядке, как вернул API. */
function prioritizeCities(cities: CdekCity[]): CdekCity[] {
  return [...cities].sort(
    (a, b) => Number(a.country_code !== "RU") - Number(b.country_code !== "RU"),
  );
}

function CityHints({
  cities,
  hasQuery,
  loading,
  onSelectCity,
}: CityHintsProps) {
  const showEmpty = !loading && hasQuery && cities.length === 0;
  const orderedCities = prioritizeCities(cities);

  return (
    <>
      {showEmpty && <p className={styles.empty}>Город не найден</p>}

      {!loading && orderedCities.length > 0 && (
        <ul className={styles.list}>
          {orderedCities.map((city) => {
            const isForeign =
              city.country_code && city.country_code !== "RU";
            return (
              <li
                key={city.code}
                className={styles.cityItem}
                onClick={() => onSelectCity(city)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelectCity(city);
                }}
              >
                <span className={styles.cityName}>{city.city}</span>
                <span className={styles.cityMeta}>
                  {[city.region, isForeign ? COUNTRY_LABELS[city.country_code!] : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

interface OfficeListProps {
  offices: CdekOffice[];
  city: CdekCity | null;
  /** Хвост запроса («тверская 12») — показываем только подходящие пункты. */
  filterTokens?: string[];
  onClearFilter?: () => void;
  type: "ALL" | "PVZ" | "POSTAMAT";
  onChangeType: (type: "ALL" | "PVZ" | "POSTAMAT") => void;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onSelect: (point: PickupPoint) => void;
}

function OfficeList({
  offices,
  city,
  filterTokens,
  onClearFilter,
  type,
  onChangeType,
  loading,
  error,
  onRetry,
  onSelect,
}: OfficeListProps) {
  const filteredOffices = useMemo(() => {
    if (!filterTokens || filterTokens.length === 0) return offices;
    // Номер дома пользователя («12», «12к1») не требуется в адресе пункта:
    // ПВЗ стоит на улице, но не в доме получателя. Цифры в отборе не
    // участвуют — фильтруем по словам (улица, ориентир, название ПВЗ).
    const words = filterTokens.filter((t) => !/^\d+/.test(t));
    if (words.length === 0) return offices;
    return offices.filter((o) => {
      const hay = `${o.name} ${o.address ?? ""}`.toLowerCase();
      return words.every((t) => hay.includes(t));
    });
  }, [offices, filterTokens]);

  const filtering =
    Boolean(filterTokens && filterTokens.length > 0) &&
    filteredOffices.length < offices.length;
  const showEmpty = !loading && filteredOffices.length === 0;

  return (
    <>
      <div className={styles.filters}>
        {DELIVERY_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={type === t.id ? styles.filterActive : styles.filter}
            onClick={() => onChangeType(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <div className={styles.spinner} />}
      {error && (
        <div className={styles.errorBox}>
          <p className={styles.error}>{error}</p>
          <button type="button" className={styles.retry} onClick={onRetry}>
            Повторить
          </button>
        </div>
      )}
      {filterTokens && filterTokens.length > 0 && !loading && !error && (
        <div className={styles.addressFilter}>
          <FiMapPin size={13} className={styles.addressFilterPin} />
          <span className={styles.addressFilterLabel}>
            {filterTokens.join(", ")}
          </span>
          <button
            type="button"
            className={styles.addressFilterClear}
            onClick={onClearFilter}
            aria-label="Показать все пункты города"
            title="Показать все пункты города"
          >
            <FiX size={14} />
          </button>
        </div>
      )}

      {filtering && filteredOffices.length > 0 && !error && (
        <p className={styles.empty}>
          Подходящих пунктов: {filteredOffices.length} из {offices.length}
        </p>
      )}

      {showEmpty && !error && (
        <p className={styles.empty}>
          {filterTokens && filterTokens.length > 0
            ? "По этому адресу пунктов не найдено"
            : "В этом городе нет пунктов выдачи"}
        </p>
      )}

      <ul className={styles.list}>
        {filteredOffices.map((office) => (
          <li
            key={office.code}
            className={styles.officeItem}
            onClick={() =>
              onSelect({
                code: office.code,
                name: office.name,
                address: office.address,
                city: office.city ?? city?.city,
                cityCode: office.city_code ?? city?.code,
                type: office.type,
              })
            }
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                onSelect({
                  code: office.code,
                  name: office.name,
                  address: office.address,
                  city: office.city ?? city?.city,
                  cityCode: office.city_code ?? city?.code,
                  type: office.type,
                });
              }
            }}
          >
            <div className={styles.officeMain}>
              <span className={styles.officeName}>{office.name}</span>
              {office.address && (
                <span className={styles.officeAddress}>{office.address}</span>
              )}
              {office.work_time && (
                <span className={styles.officeTime}>{office.work_time}</span>
              )}
            </div>
            <div className={styles.officeMeta}>
              <span className={styles.officeType}>
                {office.type === "POSTAMAT" ? "Постамат" : "ПВЗ"}
              </span>
              {office.have_cashless && (
                <span className={styles.badge}>Картой</span>
              )}
              {office.is_dressing_room && (
                <span className={styles.badge}>Примерочная</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
