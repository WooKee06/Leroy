/**
 * Варианты размеров изображений для srcSet.
 *
 * Сервер отдаёт картинки двух форматов:
 *  - Pinterest CDN: https://i.pinimg.com/1200x/... — размер зашит в путь,
 *    доступные варианты ограничены набором Pinterest (236/474/564/736/1200);
 *  - Загрузки через API: ...?w=800&h=1000&fit=crop — ширину можно заменить
 *    на любую, высоту пересчитываем по исходной пропорции.
 *
 * Для остальных хостов вариантов нет — возвращаем null, браузер
 * использует исходный src.
 */

const PINIMG = /^(https?:\/\/i\.pinimg\.com\/)(\d+)x(\/\S+)$/i;
const CROP_SIZE = /w=(\d+)&h=(\d+)&fit=crop/;

export interface ImageVariants {
  /** Кандидаты вида "url 474w", для атрибута srcSet. */
  srcSet: string;
  /** URL, который остаётся в src (fallback и для старых браузеров). */
  src: string;
}

export function buildImageVariants(
  url: string | undefined,
  widths: number[],
): ImageVariants | null {
  if (!url || widths.length === 0) return null;

  const pin = url.match(PINIMG);
  if (pin) {
    const [, host, current, rest] = pin;
    const max = Number(current);
    const usable = widths.filter((w) => w <= max);
    if (usable.length === 0) return null;
    return {
      srcSet: usable.map((w) => `${host}${w}x${rest} ${w}w`).join(", "),
      src: `${host}${usable[0]}x${rest}`,
    };
  }

  const crop = url.match(CROP_SIZE);
  if (crop) {
    const ratio = Number(crop[2]) / Number(crop[1]);
    return {
      srcSet: widths
        .map((w) => {
          const sized = url.replace(
            CROP_SIZE,
            `w=${w}&h=${Math.round(w * ratio)}&fit=crop`,
          );
          return `${sized} ${w}w`;
        })
        .join(", "),
      src: url,
    };
  }

  return null;
}
