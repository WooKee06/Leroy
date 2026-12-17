/**
 * Перехват и применение реферального кода.
 *
 * Два источника:
 *  1. Веб: URL ?ref=КОД → сохраняем в localStorage, чистим URL.
 *  2. Telegram мини-апп: initDataUnsafe.start_param (startapp=ref_КОД) —
 *     пробрасывается бэком через POST /auth/telegram → { startParam }.
 *
 * После успешного логина (если код сохранён и пользователь ещё не
 * привязан) — тихо применяем через POST /api/referrals/apply.
 * Ошибки не ломают логин (fail-safe).
 */

const REF_KEY = "leroy_ref_code";

/** Акция ограничена по сроку — единая дата для всех поверхностей. */
export const REFERRAL_PROMO_UNTIL = "10 января";

export function captureRefFromUrl(): string | null {
  try {
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("ref");
    if (ref && /^[A-Z0-9]{4,16}$/i.test(ref)) {
      const code = ref.toUpperCase();
      localStorage.setItem(REF_KEY, code);
      // Чистим URL чтобы код не висел в истории/шеринге.
      url.searchParams.delete("ref");
      window.history.replaceState({}, "", url.toString());
      return code;
    }
  } catch {
    // no-op
  }
  return null;
}

export function getStoredRefCode(): string | null {
  try {
    return localStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}

export function clearStoredRefCode(): void {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {
    // no-op
  }
}

/** Извлекает код из start_param (initDataUnsafe или ответа auth). */
export function extractRefFromStartParam(startParam: string | null | undefined): string | null {
  if (!startParam) return null;
  const match = startParam.match(/^ref_([A-Z0-9]{4,16})$/i);
  return match ? match[1].toUpperCase() : null;
}
