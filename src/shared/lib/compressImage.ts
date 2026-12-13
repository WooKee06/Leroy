/**
 * Сжимает изображение перед отправкой на сервер.
 *
 * «Сырое» фото с телефона или десктопа весит 5–15 МБ и на слабых сетях
 * регулярно умирает ещё по дороге (прокси обрывают multipart). Поэтому все
 * картинки нормализуются на клиенте: длинная сторона уменьшается до
 * `maxDim`, файл перекодируется в webp (jpeg как fallback для старых
 * WebKit). Если результат не получился меньше оригинала — отправляется
 * оригинал. Любая ошибка декодирования не блокирует загрузку.
 */
export interface CompressOptions {
  /** Максимальная сторона в пикселях. */
  maxDim?: number;
  /** Качество кодирования (0..1). */
  quality?: number;
}

/** Форматы, которые не надо трогать. */
const SKIP_TYPES = new Set(["image/gif", "image/svg+xml"]);
/** Уже компактную картинку (и без ресайза) не перекодируем. */
const SKIP_IF_SMALLER_BYTES = 300 * 1024;

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.addEventListener("load", () => {
      URL.revokeObjectURL(url);
      resolve(image);
    });
    image.addEventListener("error", () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не удалось декодировать изображение"));
    });
    image.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * WebP не поддержан повсеместно (старые WebKit молча вернут png вместо
 * webp), поэтому кодируем в webp и проверяем фактический mime. Для png с
 * прозрачностью jpeg-fallback опасен (чёрный фон), поэтому оригинал
 * возвращаем как есть.
 */
async function encodeImage(
  canvas: HTMLCanvasElement,
  quality: number,
  original: File,
): Promise<Blob | null> {
  let blob = await canvasToBlob(canvas, "image/webp", quality);
  if (blob && blob.type === "image/webp") return blob;

  if (original.type === "image/png") return null;
  blob = await canvasToBlob(canvas, "image/jpeg", quality);
  return blob && blob.type === "image/jpeg" ? blob : null;
}

export async function compressImage(
  file: File,
  { maxDim = 1600, quality = 0.85 }: CompressOptions = {},
): Promise<File> {
  if (!file.type.startsWith("image/") || SKIP_TYPES.has(file.type)) {
    return file;
  }

  let source: CanvasImageSource;
  let width = 0;
  let height = 0;
  let close: (() => void) | undefined;

  try {
    if (typeof createImageBitmap === "function") {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      width = bitmap.width;
      height = bitmap.height;
      close = () => bitmap.close();
    } else {
      const image = await loadImageFromFile(file);
      source = image;
      width = image.naturalWidth;
      height = image.naturalHeight;
    }

    const scale = Math.min(1, maxDim / Math.max(width, height));
    if (scale === 1 && file.size <= SKIP_IF_SMALLER_BYTES) {
      return file;
    }

    const outWidth = Math.max(1, Math.round(width * scale));
    const outHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = outWidth;
    canvas.height = outHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, outWidth, outHeight);

    const blob = await encodeImage(canvas, quality, file);
    if (!blob || blob.size >= file.size) return file;

    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.${ext}`, { type: blob.type });
  } catch {
    // Декодирование/кодирование не удалось — пусть сервер сам разбирается
    // с оригиналом, чем блокировать пользователю загрузку.
    return file;
  } finally {
    close?.();
  }
}
