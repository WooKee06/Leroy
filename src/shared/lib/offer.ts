/** Действующая редакция публичной оферты. При выпуске новой редакции:
 *  1) обновить текст на странице /oferta,
 *  2) поднять версию здесь,
 *  3) сервер (src/common/offer/offer.ts на серверной стороне) — сверка.
 *  Старые редакции остаются доступными по архивным ссылкам /oferta/v<N>. */
export const CURRENT_OFFER_VERSION = "1.0";

export const CURRENT_OFFER_NUMBER = "1";
export const CURRENT_OFFER_DATE = "14.12.2026";

/** Ссылка на действующую редакцию. */
export const OFFER_URL = "/oferta";

/** Ключ запоминания акцепта покупателем (по редакции). */
const BUYER_ACCEPT_KEY = (v: string) => `leroy:offer-accepted-v${v}`;

export function isOfferAcceptedByBuyer(version = CURRENT_OFFER_VERSION): boolean {
  try {
    return localStorage.getItem(BUYER_ACCEPT_KEY(version)) === "1";
  } catch {
    return false;
  }
}

export function markOfferAcceptedByBuyer(version = CURRENT_OFFER_VERSION): void {
  try {
    localStorage.setItem(BUYER_ACCEPT_KEY(version), "1");
  } catch {
    // no-op
  }
}

/** Отметка + серверный лог акцепта (дата клика в append-only журнале). */
export async function acceptOffer(
  acceptOfferApi: (version: string) => Promise<unknown>,
): Promise<void> {
  markOfferAcceptedByBuyer();
  try {
    await acceptOfferApi(CURRENT_OFFER_VERSION);
  } catch {
    // Лог не критичен для оплаты: юридический акцепт — сам платёж.
  }
}
