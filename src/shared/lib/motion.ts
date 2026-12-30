import type { Transition } from "framer-motion";

/**
 * Единый язык движения приложения (перенесено из LersTech).
 *
 * Правила:
 *  - анимируем ТОЛЬКО transform/opacity — композитор, без reflow/repaint;
 *  - одна кривая на все tween-анимации, один спринг на все shared-element;
 *  - длительности 0.15–0.28s: короче — «дёргано», длиннее — «медленно».
 */

/** Фирменная кривая: быстрый старт, мягкое торможение. */
export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Спринг shared-element пилюль (layoutId) и шторок. */
export const SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 34,
};

/** Переход страницы: opacity + небольшой сдвиг, только композитор. */
export const PAGE_TRANSITION: Transition = {
  duration: 0.28,
  ease: EASE,
};

/** Микро-переходы иконок/кнопок в CSS-переменную для scss. */
export const MOTION_CSS_VARS = {
  "--ease": `cubic-bezier(${EASE.join(", ")})`,
} as const;
