/**
 * Тематическая графика реферальной программы — конверт-приглашение.
 *
 * Один SVG на оба применения: большой декоративный в баннере на главной
 * и компактный в элементе профиля. Размером управляет обёртка (width 100%),
 * раскраской — CSS-переменные темы: --env-body, --env-stroke, --env-shade.
 */
export function EnvelopeSvg({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Тело конверта */}
      <rect
        x="9"
        y="26"
        width="78"
        height="50"
        rx="9"
        fill="var(--env-body, #ffffff)"
      />
      {/* Клапан */}
      <path
        d="M14.5 33.5 L48 57.5 L81.5 33.5"
        stroke="var(--env-stroke, rgba(84, 74, 176, 0.4))"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Верхняя кромка клапана — лёгкий объём */}
      <path
        d="M14.5 33.5 L48 57.5 L81.5 33.5 L81.5 27 C81.5 26.4 81.1 26 80.5 26 H15.5 C14.9 26 14.5 26.4 14.5 27 Z"
        fill="var(--env-shade, rgba(84, 74, 176, 0.12))"
      />
      {/* Блик на теле */}
      <rect
        x="17"
        y="63"
        width="26"
        height="3.4"
        rx="1.7"
        fill="var(--env-shade, rgba(84, 74, 176, 0.12))"
      />
    </svg>
  );
}
