import { http } from "./client";
import type { CdekCityLookupDto, CdekPickupPointLookupDto } from "./models";

export interface CdekCity {
  code: number;
  city: string;
  region?: string;
  country_code?: string;
}

export interface CdekOfficeLocation {
  address: string;
  city: string;
  city_code: number;
  longitude: number;
  latitude: number;
}

export interface CdekOfficeRaw {
  code: string;
  name: string;
  type: string;
  work_time?: string;
  have_cashless: boolean;
  have_cash: boolean;
  is_dressing_room: boolean;
  allowed_cod: boolean;
  location: CdekOfficeLocation;
}

export interface CdekOffice {
  code: string;
  name: string;
  type: "PVZ" | "POSTAMAT";
  work_time?: string;
  have_cashless: boolean;
  have_cash: boolean;
  is_dressing_room: boolean;
  allowed_cod: boolean;
  address?: string;
  city?: string;
  city_code?: number;
  location?: [number, number];
}

export class CdekApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "CdekApiError";
    this.status = status;
  }
}

function toCdekError(e: unknown): CdekApiError {
  if (e instanceof CdekApiError) return e;
  const status = (e as { status?: number })?.status ?? 0;
  const message =
    e instanceof Error ? e.message : "Не удалось получить данные СДЭК";
  return new CdekApiError(status, message);
}

export async function fetchCdekCities(
  query: string,
  size = 20,
): Promise<CdekCityLookupDto[]> {
  try {
    return await http.get<CdekCityLookupDto[]>("/cdek/cities", { query, size });
  } catch (e) {
    throw toCdekError(e);
  }
}

export async function fetchCdekPickupPoints(
  cityCode: number,
  size = 30,
): Promise<CdekPickupPointLookupDto[]> {
  try {
    return await http.get<CdekPickupPointLookupDto[]>("/cdek/pickup-points", {
      cityCode,
      size,
    });
  } catch (e) {
    throw toCdekError(e);
  }
}

/** Backward-compatible city search for existing pickup widgets. */
export async function searchCities(query: string): Promise<CdekCity[]> {
  const data = await fetchCdekCities(query, 10);
  return data.map((c) => ({
    code: c.code,
    city: c.name,
    // Регион и страна нужны, чтобы различать одноимённые города:
    // Москва (RU), Москва (PL) и Москва в Тверской/Псковской области.
    region: c.region,
    country_code: c.countryCode,
  }));
}

/** Backward-compatible office lookup for existing pickup widgets. */
export async function getOffices(
  cityCode: number,
  type?: "PVZ" | "POSTAMAT" | "ALL",
): Promise<CdekOffice[]> {
  const data = await fetchCdekPickupPoints(cityCode, 100);
  return data
    .map((p) => {
      const rawType = String((p as { type?: string }).type ?? "").toUpperCase();
      const officeType: "PVZ" | "POSTAMAT" =
        rawType === "POSTAMAT" ? "POSTAMAT" : "PVZ";
      return {
        code: p.code,
        name: p.name,
        type: officeType,
        have_cashless: false,
        have_cash: false,
        is_dressing_room: false,
        allowed_cod: false,
        address: p.address,
        city_code: cityCode,
      };
    })
    .filter((o) => {
      if (!type || type === "ALL") return true;
      // New /cdek/pickup-points endpoint may not expose office type;
      // don't hide all points behind an unknown-type filter.
      const hasTypedData = data.some(
        (p) =>
          String((p as { type?: string }).type ?? "").toUpperCase() ===
          "POSTAMAT",
      );
      if (!hasTypedData) return true;
      return o.type === type;
    });
}
