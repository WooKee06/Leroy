/**
 * Контакт покупателя для чека 54-ФЗ («Чеки от ЮKassa»).
 *
 * Telegram-пользователь не имеет email — данные берём в момент действия
 * (пополнение / оплата заказа) и запоминаем в localStorage, чтобы в
 * следующий раз подставить автоматически.
 */
const STORAGE_KEY = "leroy:receipt-email";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidReceiptEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function getReceiptEmail(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveReceiptEmail(email: string): void {
  try {
    const trimmed = email.trim();
    if (isValidReceiptEmail(trimmed)) {
      localStorage.setItem(STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // localStorage может быть недоступен (приватный режим) — не критично.
  }
}
