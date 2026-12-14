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
