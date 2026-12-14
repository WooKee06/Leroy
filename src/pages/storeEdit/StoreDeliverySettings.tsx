import { useEffect, useMemo, useState } from "react";
import { FiSave } from "react-icons/fi";
import { leroyApi } from "@shared/api/leroyApi";
import type {
  CdekCityLookupDto,
  CdekPickupPointLookupDto,
  StoreDeliverySettingsDto,
} from "@shared/api/models";
import { useDebounce } from "@shared/lib/hooks/useDebounce";
import styles from "./StoreDeliverySettings.module.scss";

interface Props {
  storeId: string;
}

type HandoffType = "COURIER" | "PVZ";

export default function StoreDeliverySettings({ storeId }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [handoffType, setHandoffType] = useState<HandoffType>("COURIER");
  const [senderCityCode, setSenderCityCode] = useState<number | null>(null);
  const [senderCityName, setSenderCityName] = useState("");
  const [senderCityRegion, setSenderCityRegion] = useState<string | undefined>();
  const [cityQuery, setCityQuery] = useState("");
  const [cities, setCities] = useState<CdekCityLookupDto[]>([]);
  const [cityLoading, setCityLoading] = useState(false);
  const [senderAddress, setSenderAddress] = useState("");
  const [senderPvzCode, setSenderPvzCode] = useState("");
  const [pvzQuery, setPvzQuery] = useState("");
  const [pvzPoints, setPvzPoints] = useState<CdekPickupPointLookupDto[]>([]);
  const [pvzLoading, setPvzLoading] = useState(false);
  const [senderPhone, setSenderPhone] = useState("");
  const [senderCompany, setSenderCompany] = useState("");
  const [senderName, setSenderName] = useState("");
  const [isEnabled, setIsEnabled] = useState(true);

  const debouncedCity = useDebounce(cityQuery, 350);
  const debouncedPvz = useDebounce(pvzQuery, 350);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    leroyApi
      .storeDeliverySettings(storeId)
      .then((data: StoreDeliverySettingsDto | null) => {
        if (!alive || !data) return;
        setHandoffType(data.handoffType);
        setSenderCityCode(data.senderCityCode);
        setSenderCityName(data.senderCityName ?? "");
        setCityQuery(data.senderCityName ?? "");
        setSenderAddress(data.senderAddress ?? "");
        setSenderPvzCode(data.senderPvzCode ?? "");
        setPvzQuery(data.senderPvzCode ?? "");
        setSenderPhone(data.senderPhone ?? "");
        setSenderCompany(data.senderCompany ?? "");
        setSenderName(data.senderName ?? "");
        setIsEnabled(data.isEnabled ?? true);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [storeId]);

  useEffect(() => {
    const q = debouncedCity.trim();
    if (q.length < 2) {
      setCities([]);
      return;
    }
    let alive = true;
    setCityLoading(true);
    leroyApi
      .cdekCities(q, 20)
      .then((res) => {
        if (alive) setCities(res);
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : "Не удалось найти город");
      })
      .finally(() => {
        if (alive) setCityLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [debouncedCity]);

  useEffect(() => {
    if (handoffType !== "PVZ" || !senderCityCode) {
      setPvzPoints([]);
      return;
    }
    const q = debouncedPvz.trim();
    // Load PVZ points for the selected city; query just filters client-side.
    let alive = true;
    setPvzLoading(true);
    leroyApi
      .cdekPickupPoints(senderCityCode, 30)
      .then((res) => {
        if (!alive) return;
        const filtered = q
          ? res.filter(
              (p) =>
                p.code.toLowerCase().includes(q.toLowerCase()) ||
                p.name.toLowerCase().includes(q.toLowerCase()) ||
                (p.address ?? "").toLowerCase().includes(q.toLowerCase()),
            )
          : res;
        setPvzPoints(filtered);
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : "Не удалось загрузить ПВЗ");
      })
      .finally(() => {
        if (alive) setPvzLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [debouncedPvz, handoffType, senderCityCode]);

  /**
   * Российские города — первыми: в справочнике СДЭК есть одноимённые
   * локации в Польше и Таджикистане, для продавца из РФ это шум.
   */
  const sortedCities = useMemo(
    () =>
      [...cities].sort((a, b) =>
        Number(b.countryCode === "RU") - Number(a.countryCode === "RU"),
      ),
    [cities],
  );

  const selectCity = (city: CdekCityLookupDto) => {    setSenderCityCode(city.code);
    setSenderCityName(city.name);
    setSenderCityRegion(city.region);
    setCityQuery(city.name);
    setCities([]);
    setSenderPvzCode("");
    setPvzQuery("");
  };

  const selectPvz = (point: CdekPickupPointLookupDto) => {
    setSenderPvzCode(point.code);
    setPvzQuery(`${point.code} — ${point.address || point.name}`);
    setPvzPoints([]);
  };

  const save = async () => {
    setError(null);
    setSaved(false);
    if (!senderCityCode) {
      setError("Выберите город отправления из списка СДЭК");
      return;
    }
    if (!senderPhone.trim()) {
      setError("Укажите телефон отправителя");
      return;
    }
    if (handoffType === "COURIER" && !senderAddress.trim()) {
      setError("Укажите адрес, откуда курьер заберёт посылку");
      return;
    }
    if (handoffType === "PVZ" && !senderPvzCode.trim()) {
      setError("Выберите ПВЗ отправления из списка");
      return;
    }

    setSaving(true);
    try {
      await leroyApi.upsertStoreDeliverySettings(storeId, {
        storeId,
        handoffType,
        senderCityCode,
        senderCityName: senderCityName || undefined,
        senderAddress: handoffType === "COURIER" ? senderAddress.trim() : undefined,
        senderPhone: senderPhone.trim(),
        senderCompany: senderCompany.trim() || undefined,
        senderName: senderName.trim() || undefined,
        senderPvzCode: handoffType === "PVZ" ? senderPvzCode.trim() : undefined,
        isEnabled,
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить настройки");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className={styles.hint}>Загрузка настроек доставки…</p>;
  }

  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h2 className={styles.title}>Настройки доставки СДЭК</h2>
        <p className={styles.hint}>
          Если не заполнить, доставка считается по общим настройкам площадки.
        </p>
      </div>

      <label className={styles.toggleRow}>
        <input
          type="checkbox"
          checked={isEnabled}
          onChange={(e) => setIsEnabled(e.target.checked)}
        />
        <span>Использовать настройки магазина</span>
      </label>

      <div className={styles.modeRow}>
        <button
          type="button"
          className={handoffType === "COURIER" ? styles.modeActive : styles.mode}
          onClick={() => setHandoffType("COURIER")}
        >
          Курьер заберёт
        </button>
        <button
          type="button"
          className={handoffType === "PVZ" ? styles.modeActive : styles.mode}
          onClick={() => setHandoffType("PVZ")}
        >
          Я отвезу в ПВЗ
        </button>
      </div>

      <div className={styles.field}>
        <span className={styles.label}>Город отправления</span>
        <input
          className={styles.input}
          value={cityQuery}
          onChange={(e) => {
            setCityQuery(e.target.value);
            setSenderCityCode(null);
            setSenderCityRegion(undefined);
          }}
          placeholder="Начните вводить город"
        />
        {cityLoading && <p className={styles.hint}>Поиск городов…</p>}
        {senderCityCode && !cityLoading && (
          <p className={styles.cityConfirmed}>
            <b>{senderCityName || cityQuery}</b>
            {senderCityRegion && <> — {senderCityRegion}</>}
            <span className={styles.cityCodeTag}>код СДЭК {senderCityCode}</span>
          </p>
        )}
        {cities.length > 0 && (
          <div className={styles.suggestions}>
            {sortedCities.map((city) => (
              <button
                key={city.code}
                type="button"
                className={styles.suggestion}
                onClick={() => selectCity(city)}
              >
                {city.name}
                {city.region && (
                  <span className={styles.suggestionRegion}>{city.region}</span>
                )}
                {city.countryCode && city.countryCode !== "RU" && (
                  <span className={styles.suggestionRegion}>
                    {city.countryCode}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {handoffType === "COURIER" ? (
        <div className={styles.field}>
          <span className={styles.label}>Адрес забора</span>
          <input
            className={styles.input}
            value={senderAddress}
            onChange={(e) => setSenderAddress(e.target.value)}
            placeholder="Улица, дом, квартира"
          />
        </div>
      ) : (
        <div className={styles.field}>
          <span className={styles.label}>ПВЗ отправления</span>
          <input
            className={styles.input}
            value={pvzQuery}
            onChange={(e) => {
              setPvzQuery(e.target.value);
              setSenderPvzCode("");
            }}
            placeholder={senderCityCode ? "Код или адрес ПВЗ" : "Сначала выберите город"}
            disabled={!senderCityCode}
          />
          {pvzLoading && <p className={styles.hint}>Загрузка ПВЗ…</p>}
          {pvzPoints.length > 0 && (
            <div className={styles.suggestions}>
              {pvzPoints.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  className={styles.suggestion}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectPvz(p)}
                >
                  <strong>{p.code}</strong> {p.address || p.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={styles.field}>
        <span className={styles.label}>Телефон отправителя</span>
        <input
          className={styles.input}
          value={senderPhone}
          onChange={(e) => setSenderPhone(e.target.value)}
          placeholder="+79990001122"
        />
      </div>

      <div className={styles.field}>
        <span className={styles.label}>Компания / магазин (необязательно)</span>
        <input
          className={styles.input}
          value={senderCompany}
          onChange={(e) => setSenderCompany(e.target.value)}
        />
      </div>

      <div className={styles.field}>
        <span className={styles.label}>Имя отправителя (необязательно)</span>
        <input
          className={styles.input}
          value={senderName}
          onChange={(e) => setSenderName(e.target.value)}
        />
      </div>

      {error && <p className={styles.error}>{error}</p>}
      {saved && <p className={styles.success}>Настройки сохранены</p>}

      <button
        type="button"
        className={styles.saveBtn}
        onClick={() => void save()}
        disabled={saving}
      >
        <FiSave size={16} /> {saving ? "Сохраняем…" : "Сохранить настройки доставки"}
      </button>
    </section>
  );
}
