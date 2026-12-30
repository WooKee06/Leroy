
import { FiImage, FiPackage, FiPlus, FiTool, FiX } from "react-icons/fi";
import { observer } from "mobx-react-lite";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { catalogStore } from "@shared/stores/catalogStore";
import { leroyApi } from "@shared/api/leroyApi";
import { fileUrlFromApi } from "@shared/api/client";
import type { ProductDto, StoreDto } from "@shared/api/models";
import ImageCropModal from "@shared/ui/ImageCropModal";
import ModalSheet from "@shared/ui/ModalSheet/ModalSheet";
import Tabs, { type TabItem } from "@shared/ui/Tabs/Tabs";
import { CURRENT_OFFER_VERSION } from "@shared/lib/offer";
import styles from "./CreateSheets.module.scss";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  onDone: (store?: StoreDto) => void;
}

/** Object URL живёт, пока файл есть в списке, и освобождается при удалении. */
function useObjectUrls(files: File[]) {
  const previewsRef = useRef<Map<File, string>>(new Map());
  const [previews, setPreviews] = useState<Map<File, string>>(() => new Map());

  useLayoutEffect(() => {
    const previous = previewsRef.current;
    const next = new Map<File, string>();

    for (const file of files) {
      if (next.has(file)) continue;
      next.set(file, previous.get(file) ?? URL.createObjectURL(file));
    }
    for (const [file, url] of previous) {
      if (!next.has(file)) URL.revokeObjectURL(url);
    }

    previewsRef.current = next;
    setPreviews(next);
  }, [files]);

  useEffect(
    () => () => {
      for (const url of previewsRef.current.values()) URL.revokeObjectURL(url);
      previewsRef.current = new Map();
    },
    [],
  );

  return previews;
}

function useObjectUrl(file: File | undefined) {
  const files = useMemo(() => (file ? [file] : []), [file]);
  const previews = useObjectUrls(files);
  return file ? previews.get(file) : undefined;
}

function GalleryField({
  existingImages,
  removedImages,
  onRemoveExisting,
  newFiles,
  onChangeNewFiles,
}: {
  existingImages: string[];
  removedImages: Set<string>;
  onRemoveExisting: (url: string) => void;
  newFiles: File[];
  onChangeNewFiles: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const visibleExisting = existingImages.filter((u) => !removedImages.has(u));
  const newPreviews = useObjectUrls(newFiles);

  const addFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length) onChangeNewFiles([...newFiles, ...picked]);
    e.target.value = "";
  };

  const removeNewFile = (i: number) =>
    onChangeNewFiles(newFiles.filter((_, idx) => idx !== i));

  const total = visibleExisting.length + newFiles.length;

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
    setIndex((prev) => (prev === next ? prev : next));
  };

  return (
    <div className={styles.galleryWrap}>
      <span className={styles.fieldLabel}>Фотографии</span>

      {total === 0 ? (
        <button
          type="button"
          className={styles.galleryEmpty}
          onClick={() => inputRef.current?.click()}
        >
          <FiImage size={22} />
          <span>Добавить фото</span>
        </button>
      ) : (
        <>
          <div className={styles.galleryPreview}>
            <div
              ref={trackRef}
              className={styles.galleryTrack}
              onScroll={handleScroll}
            >
              {visibleExisting.map((src) => (
                <div className={styles.gallerySlide} key={`existing-${src}`}>
                  <img src={src} className={styles.galleryImage} alt="" loading="lazy" decoding="async" />
                </div>
              ))}
              {newFiles.map((file) => {
                const preview = newPreviews.get(file);
                if (!preview) return null;
                return (
                  <div className={styles.gallerySlide} key={preview}>
                    <img
                      src={preview}
                      className={styles.galleryImage}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                );
              })}
            </div>
            {total > 1 && (
              <div className={styles.galleryDots}>
                {Array.from({ length: total }, (_, i) => (
                  <span key={i} className={i === index ? styles.galleryDotActive : styles.galleryDot} />
                ))}
              </div>
            )}
            <span className={styles.galleryCount}>
              {total} {total === 1 ? "фото" : "фото"}
            </span>
          </div>

          <div className={styles.galleryThumbs}>
            {visibleExisting.map((url) => (
              <div key={`existing-${url}`} className={styles.thumb}>
                <img
                  src={url}
                  className={styles.thumbImage}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <button
                  type="button"
                  className={styles.thumbRemove}
                  onClick={() => onRemoveExisting(url)}
                  aria-label="Удалить фото"
                >
                  <FiX size={12} />
                </button>
              </div>
            ))}
            {newFiles.map((file, i) => {
              const preview = newPreviews.get(file);
              if (!preview) return null;
              return (
                <div key={preview} className={styles.thumb}>
                  <img
                    src={preview}
                    className={styles.thumbImage}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <button
                    type="button"
                    className={styles.thumbRemove}
                    onClick={() => removeNewFile(i)}
                    aria-label="Удалить фото"
                  >
                    <FiX size={12} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className={styles.thumbAdd}
              onClick={() => inputRef.current?.click()}
              aria-label="Добавить фото"
            >
              <FiPlus size={18} />
            </button>
          </div>
        </>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className={styles.hiddenFile}
        onChange={addFiles}
      />
    </div>
  );
}

/**
 * Тело формы создания магазина. Монтируется по ключу на каждое открытие:
 * стейт инициализируется в первом рендере — без синхронного сброса в
 * useLayoutEffect (двойной рендер в момент старта анимации открытия).
 */
function StoreCreateForm({ onClose, onDone }: Omit<SheetProps, "open">) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [logoFile, setLogoFile] = useState<File | undefined>(undefined);
  const [coverFile, setCoverFile] = useState<File | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropRequest, setCropRequest] = useState<{
    file: File;
    target: "logo" | "cover";
  } | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const coverPreview = useObjectUrl(coverFile);
  const avatarPreview = useObjectUrl(logoFile);

  const pickCover = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setCropRequest({ file, target: "cover" });
    e.target.value = "";
  };

  const pickAvatar = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setCropRequest({ file, target: "logo" });
    e.target.value = "";
  };

  const applyCrop = (file: File) => {
    if (cropRequest?.target === "logo") setLogoFile(file);
    else if (cropRequest?.target === "cover") setCoverFile(file);
    setCropRequest(null);
  };

  const [offerAccepted, setOfferAccepted] = useState(false);

  const submit = async () => {
    const sellerName = name.trim();
    if (!sellerName) {
      setError("Укажите название магазина");
      return;
    }
    if (!offerAccepted) {
      setError("Примите условия публичной оферты, чтобы создать магазин");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const [logoUrl, coverUrl] = await Promise.all([
        logoFile
          ? leroyApi.upload(logoFile).then((r) => fileUrlFromApi(r.url))
          : Promise.resolve(undefined),
        coverFile
          ? leroyApi.upload(coverFile).then((r) => fileUrlFromApi(r.url))
          : Promise.resolve(undefined),
      ]);
      const store = await leroyApi.createStore({
        name: sellerName,
        description: description.trim() || undefined,
        logoUrl,
        coverUrl,
        offerAccepted,
        offerVersion: CURRENT_OFFER_VERSION,
      });
      onDone(store);
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : "Не удалось создать магазин. Попробуйте ещё раз",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
            <div className={styles.handle} />
            <button
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Закрыть"
            >
              <FiX size={18} />
            </button>

            <h2 className={styles.sheetTitle}>Создать магазин</h2>
            <p className={styles.sheetSubtitle}>
              Как будет выглядеть ваша страница
            </p>

            <div className={styles.storeSkeleton}>
              <button
                type="button"
                className={styles.coverArea}
                onClick={() => coverInputRef.current?.click()}
              >
                {coverPreview && (
                  <img
                    className={styles.coverPreview}
                    src={coverPreview}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                )}
                <span className={styles.coverHint}>
                  {coverPreview ? "Заменить шапку" : "Добавить шапку"}
                </span>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  className={styles.hiddenFile}
                  onChange={pickCover}
                />
              </button>

              <button
                type="button"
                className={styles.avatarArea}
                onClick={() => avatarInputRef.current?.click()}
              >
                {avatarPreview ? (
                  <img
                    className={styles.avatarPreview}
                    src={avatarPreview}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className={styles.avatarPlaceholder}>
                    <FiPlus size={26} />
                  </span>
                )}
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className={styles.hiddenFile}
                  onChange={pickAvatar}
                />
              </button>
            </div>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Название</span>
              <input
                className={styles.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Название магазина"
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Описание</span>
              <textarea
                className={`${styles.input} ${styles.textarea}`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Коротко о магазине"
                rows={3}
              />
            </label>

            {error && <p className={styles.error}>{error}</p>}

            <label className={styles.offerRow}>
              <input
                type="checkbox"
                checked={offerAccepted}
                onChange={(e) => setOfferAccepted(e.target.checked)}
              />
              <span>
                С условиями{" "}
                <a href="/oferta" target="_blank" rel="noreferrer">
                  публичной оферты № 1
                </a>{" "}
                ознакомлен и согласен (акцепт оферты фиксируется вместе с
                датой и принятой редакцией)
              </span>
            </label>

            <button
              className={styles.submitBtn}
              onClick={() => void submit()}
              disabled={saving || !offerAccepted}
            >
              {saving ? "Создаём…" : "Создать магазин"}
            </button>

    <ImageCropModal
      open={cropRequest !== null}
      file={cropRequest?.file ?? null}
      title={cropRequest?.target === "cover" ? "Обрезка шапки" : "Обрезка аватарки"}
      aspect={cropRequest?.target === "cover" ? 16 / 9 : 1}
      cropShape={cropRequest?.target === "cover" ? "rect" : "round"}
      outputWidth={cropRequest?.target === "cover" ? 1440 : 512}
      onCancel={() => setCropRequest(null)}
      onApply={applyCrop}
    />
    </>
  );
}

export const StoreCreateSheet = observer(function StoreCreateSheet({
  open,
  onClose,
  onDone,
}: SheetProps) {
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      ariaLabel="Создание магазина"
      className={styles.sheet}
      zIndex={100}
    >
      {open && (
        <StoreCreateForm key="store-create" onClose={onClose} onDone={onDone} />
      )}
    </ModalSheet>
  );
});

interface ProductSheetProps extends SheetProps {
  mode?: "create" | "edit";
  initialProduct?: ProductDto;
}

/** Тип продажи: обычный складской товар или изготовление на заказ. */
const SALE_TYPE_TABS: TabItem<"ready" | "made">[] = [
  { id: "ready", label: "Готов к отправке", icon: <FiPackage size={16} /> },
  { id: "made", label: "На заказ", icon: <FiTool size={16} /> },
];

/**
 * Тело формы товара. Монтируется по ключу (create / edit-<id>) на каждое
 * открытие: состояние инициализируется из initialProduct в первом рендере —
 * один рендер на открытие, без синхронного пересброса в useLayoutEffect.
 */
function ProductForm({
  onClose,
  onDone,
  mode = "create",
  initialProduct,
}: Omit<ProductSheetProps, "open">) {
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [price, setPrice] = useState(
    initialProduct ? String(initialProduct.price ?? "") : "",
  );
  const [oldPrice, setOldPrice] = useState(
    initialProduct?.oldPrice != null ? String(initialProduct.oldPrice) : "",
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialProduct?.categoryId ?? "",
  );
  const [description, setDescription] = useState(
    initialProduct?.description ?? "",
  );
  const [stock, setStock] = useState(
    initialProduct ? String(initialProduct.stock ?? "") : "",
  );
  const [tags, setTags] = useState((initialProduct?.tags ?? []).join(", "));
  // Товар «на изготовление»: продавец указывает срок производства.
  const [isMadeToOrder, setIsMadeToOrder] = useState(
    initialProduct?.isMadeToOrder ?? false,
  );
  const [productionDays, setProductionDays] = useState(
    initialProduct?.productionDays ? String(initialProduct.productionDays) : "",
  );
  // Характеристики: базовые поля выбранной категории + любые свои.
  const [attrs, setAttrs] = useState<Array<{ name: string; value: string }>>(
    () =>
      (initialProduct?.attributes ?? []).map((a) => ({
        name: a.name,
        value: a.value,
      })),
  );

  // При выборе категории добавляем её базовые поля (если их ещё нет),
  // чтобы блок характеристик не был пустым. Зависимость — сама категория:
  // сработает и при выборе, и если каталог догрузился позже клика.
  const selectedCategory = catalogStore.categories.find(
    (c) => c.id === categoryId,
  );
  useEffect(() => {
    const base: string[] = selectedCategory?.baseAttributes ?? [];
    if (base.length === 0) return;
    setAttrs((prev) => {
      const known = new Set(prev.map((a) => a.name.trim().toLowerCase()));
      const missing = base
        .map((n) => n.trim())
        .filter((n) => n && !known.has(n.toLowerCase()));
      if (missing.length === 0) return prev;
      return [...prev, ...missing.map((name) => ({ name, value: "" }))];
    });
  }, [selectedCategory]);
  const [weightG, setWeightG] = useState(
    initialProduct ? String(initialProduct.weightG ?? "") : "",
  );
  const [lengthCm, setLengthCm] = useState(
    initialProduct ? String(initialProduct.lengthCm ?? "") : "",
  );
  const [widthCm, setWidthCm] = useState(
    initialProduct ? String(initialProduct.widthCm ?? "") : "",
  );
  const [heightCm, setHeightCm] = useState(
    initialProduct ? String(initialProduct.heightCm ?? "") : "",
  );
  const [variants, setVariants] = useState<
    Array<{
      type: "size" | "color";
      value: string;
      hex?: string;
      /** Фото варианта: для цвета покупатель увидит свотч-картинку. */
      imageUrl?: string;
      stock?: number;
      price?: number;
    }>
  >(() =>
    (initialProduct?.variants ?? []).map((v) => ({
      type: v.type,
      value: v.value,
      hex: v.hex,
      imageUrl: v.imageUrl,
      stock: v.stock,
      price: v.price != null ? Number(v.price) : undefined,
    })),
  );
  const [variantUploading, setVariantUploading] = useState(false);
  const [existingImages] = useState<string[]>(
    initialProduct?.images ?? [],
  );
  const [removedImages, setRemovedImages] = useState<Set<string>>(new Set());
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = catalogStore.categories.filter((c) => c.id !== "all");

  // Прогрев каталога — после отрисовки, не в момент монтирования.
  useEffect(() => {
    void catalogStore.load();
  }, []);

  const addVariant = (type: "size" | "color") => {
    setVariants((prev) => [...prev, { type, value: "", stock: 0 }]);
  };

  const updateVariant = (
    index: number,
    patch: Partial<(typeof variants)[number]>,
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    );
  };

  /**
   * Фото к цвету: загружается как обычная картинка (клиентское сжатие
   * уже внутри leroyApi.upload) и сохраняется в варианте — на странице
   * товара такой цвет станет свотчем-картинкой.
   */
  const uploadVariantImage = async (
    index: number,
    file: File | undefined,
  ) => {
    if (!file) return;
    setVariantUploading(true);
    try {
      const res = await leroyApi.upload(file);
      updateVariant(index, { imageUrl: res.url });
    } catch {
      setError("Не удалось загрузить фото цвета. Попробуйте ещё раз.");
    } finally {
      setVariantUploading(false);
    }
  };

  const removeVariant = (index: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  const parseIntOrUndefined = (value: string): number | undefined => {
    const n = parseInt(value.trim(), 10);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };

  const setAttr = (index: number, patch: { name?: string; value?: string }) => {
    setAttrs((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...patch } : a)),
    );
  };

  const removeAttr = (index: number) => {
    setAttrs((prev) => prev.filter((_, i) => i !== index));
  };

  const addAttr = () => {
    setAttrs((prev) => [...prev, { name: "", value: "" }]);
  };

  const parseNumberOrUndefined = (value: string): number | undefined => {
    const n = Number(value.trim());
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const submit = async () => {
    const parsedPrice = Number(price);
    if (!name.trim()) {
      setError("Укажите название товара");
      return;
    }
    if (!price || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError("Укажите цену");
      return;
    }
    if (!categoryId) {
      setError("Выберите категорию");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const newUrls = await Promise.all(
        newFiles.map((f) =>
          leroyApi.upload(f).then((r) => fileUrlFromApi(r.url)),
        ),
      );
      const images = [
        ...existingImages.filter((url) => !removedImages.has(url)),
        ...newUrls,
      ];
      const payload = {
        name: name.trim(),
        price: parsedPrice,
        categoryId,
        description: description.trim() || undefined,
        images: images.length ? images : undefined,
        stock: parseIntOrUndefined(stock),
        isMadeToOrder,
        productionDays: isMadeToOrder
          ? parseIntOrUndefined(productionDays) ?? 7
          : undefined,
        oldPrice: parseNumberOrUndefined(oldPrice),
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        attributes:
          attrs
            .map((a) => ({
              name: a.name.trim().slice(0, 60),
              value: a.value.trim().slice(0, 300),
            }))
            .filter((a) => a.name)
            .length > 0
            ? attrs
                .map((a) => ({
                  name: a.name.trim().slice(0, 60),
                  value: a.value.trim().slice(0, 300),
                }))
                .filter((a) => a.name)
            : undefined,
        variants: variants.length
          ? variants
              .filter((v) => v.value.trim())
              .map((v) => ({
                type: v.type,
                value: v.value.trim(),
                hex: v.type === "color" ? v.hex?.trim() || undefined : undefined,
                imageUrl:
                  v.type === "color" ? v.imageUrl || undefined : undefined,
                stock: v.stock,
                price: v.price,
              }))
          : undefined,
        weightG: parseIntOrUndefined(weightG),
        lengthCm: parseIntOrUndefined(lengthCm),
        widthCm: parseIntOrUndefined(widthCm),
        heightCm: parseIntOrUndefined(heightCm),
      };
      if (mode === "edit" && initialProduct) {
        await leroyApi.updateProduct(initialProduct.id, payload);
      } else {
        await leroyApi.createProduct(payload);
      }
      onDone();
    } catch {
      setError(
        mode === "edit"
          ? "Не удалось обновить товар. Попробуйте ещё раз"
          : "Не удалось создать товар. Попробуйте ещё раз",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
            <div className={styles.handle} />
            <button
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Закрыть"
            >
              <FiX size={18} />
            </button>

            <h2 className={styles.sheetTitle}>
              {mode === "edit" ? "Редактировать товар" : "Добавить товар"}
            </h2>
            <p className={styles.sheetSubtitle}>
              {mode === "edit"
                ? "Обновите параметры товара"
                : "Укажите параметры нового товара"}
            </p>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Название</span>
              <input
                className={styles.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Название товара"
              />
            </label>

            <div className={styles.twoCol}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Цена</span>
                <input
                  className={styles.input}
                  inputMode="numeric"
                  value={price}
                  onChange={(e) =>
                    setPrice(e.target.value.replace(/[^\d.]/g, ""))
                  }
                  placeholder="1 250"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Старая цена</span>
                <input
                  className={styles.input}
                  inputMode="numeric"
                  value={oldPrice}
                  onChange={(e) =>
                    setOldPrice(e.target.value.replace(/[^\d.]/g, ""))
                  }
                  placeholder="2 000"
                />
              </label>
            </div>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Категория</span>
              <div className={styles.chips}>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    className={
                      categoryId === c.id ? styles.chipActive : styles.chip
                    }
                    onClick={() => setCategoryId(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Описание</span>
              <textarea
                className={`${styles.input} ${styles.textarea}`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Описание товара"
                rows={3}
              />
            </label>

            <div className={styles.twoCol}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Остаток</span>
                <input
                  className={styles.input}
                  inputMode="numeric"
                  value={stock}
                  onChange={(e) =>
                    setStock(e.target.value.replace(/[^\d]/g, ""))
                  }
                  placeholder="10"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Теги (через запятую)</span>
                <input
                  className={styles.input}
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="new, sale"
                />
              </label>
            </div>

            {/* Тип продажи: сегмент-контрол, как табы «Товары/Заказы/Баланс» */}
            <div className={styles.saleTypeSection}>
              <span className={styles.fieldLabel}>Тип продажи</span>
              <div className={styles.saleTypeTabs}>
                <Tabs
                  tabs={SALE_TYPE_TABS}
                  activeTab={isMadeToOrder ? "made" : "ready"}
                  onChange={(id) => setIsMadeToOrder(id === "made")}
                />
              </div>
              {isMadeToOrder && (                <div className={styles.saleTypeDetails}>
                  <label className={styles.daysField}>
                    <span className={styles.daysFieldLabel}>
                      Срок изготовления
                    </span>
                    <span className={styles.daysInputWrap}>
                      <input
                        className={styles.daysInput}
                        inputMode="numeric"
                        value={productionDays}
                        onChange={(e) =>
                          setProductionDays(
                            e.target.value.replace(/[^\d]/g, "").slice(0, 3),
                          )
                        }
                        placeholder="7"
                      />
                      <span className={styles.daysSuffix}>дней</span>
                    </span>
                  </label>
                  <span className={styles.daysHint}>
                    Покажем покупателю на странице товара: «Изготавливается на
                    заказ · N дней».
                  </span>
                </div>
              )}
            </div>

            {/* ── Характеристики: базовые поля категории + свои ── */}
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Характеристики</span>
              <div className={styles.attrs}>
                {attrs.map((attr, index) => (
                  <div key={index} className={styles.attrRow}>
                    <input
                      className={`${styles.input} ${styles.attrName}`}
                      value={attr.name}
                      onChange={(e) => setAttr(index, { name: e.target.value })}
                      placeholder="Название (Цвет…)"
                      maxLength={60}
                    />
                    <input
                      className={`${styles.input} ${styles.attrValue}`}
                      value={attr.value}
                      onChange={(e) => setAttr(index, { value: e.target.value })}
                      placeholder="Значение"
                      maxLength={300}
                    />
                    <button
                      type="button"
                      className={styles.attrRemove}
                      onClick={() => removeAttr(index)}
                      aria-label="Удалить характеристику"
                    >
                      <FiX size={16} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className={styles.attrAdd}
                  onClick={addAttr}
                >
                  <FiPlus size={15} />
                  Добавить характеристику
                </button>
              </div>
            </div>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>Варианты</span>
              <div className={styles.variants}>
                {variants.map((variant, index) => (
                  <div key={index} className={styles.variantRow}>
                    <select
                      className={styles.input}
                      value={variant.type}
                      onChange={(e) =>
                        updateVariant(index, {
                          type: e.target.value as "size" | "color",
                        })
                      }
                    >
                      <option value="size">Размер</option>
                      <option value="color">Цвет</option>
                    </select>
                    <input
                      className={styles.input}
                      value={variant.value}
                      onChange={(e) =>
                        updateVariant(index, { value: e.target.value })
                      }
                      placeholder={
                        variant.type === "color" ? "Напр. Красный" : "Напр. XL"
                      }
                    />
                    <input
                      className={styles.input}
                      inputMode="numeric"
                      value={variant.stock ?? ""}
                      onChange={(e) =>
                        updateVariant(index, {
                          stock: parseIntOrUndefined(e.target.value),
                        })
                      }
                      placeholder="Остаток"
                    />
                    <input
                      className={styles.input}
                      inputMode="numeric"
                      value={variant.price ?? ""}
                      onChange={(e) =>
                        updateVariant(index, {
                          price: parseNumberOrUndefined(e.target.value),
                        })
                      }
                      placeholder="Цена (не обязательно)"
                    />
                    {variant.type === "color" && (
                      <label
                        className={
                          variant.imageUrl
                            ? styles.variantPhotoFilled
                            : styles.variantPhoto
                        }
                        title={
                          variant.imageUrl
                            ? "Фото цвета — нажми, чтобы заменить"
                            : "Добавить фото цвета"
                        }
                      >
                        {variant.imageUrl ? (
                          <img src={fileUrlFromApi(variant.imageUrl)} alt="" />
                        ) : (
                          <FiImage size={16} />
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          disabled={variantUploading}
                          onChange={(e) => {
                            void uploadVariantImage(
                              index,
                              e.target.files?.[0],
                            );
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      className={styles.variantRemove}
                      onClick={() => removeVariant(index)}
                      aria-label="Удалить вариант"
                    >
                      <FiX size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <div className={styles.variantActions}>
                <button
                  type="button"
                  className={styles.variantAdd}
                  onClick={() => addVariant("size")}
                >
                  <FiPlus size={14} /> Размер
                </button>
                <button
                  type="button"
                  className={styles.variantAdd}
                  onClick={() => addVariant("color")}
                >
                  <FiPlus size={14} /> Цвет
                </button>
              </div>
            </div>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>Вес и габариты</span>
              <div className={styles.dimsRow}>
                <label className={styles.dimField}>
                  <span>Вес, г</span>
                  <input
                    className={styles.input}
                    inputMode="numeric"
                    value={weightG}
                    onChange={(e) =>
                      setWeightG(e.target.value.replace(/[^\d]/g, ""))
                    }
                    placeholder="500"
                  />
                </label>
                <label className={styles.dimField}>
                  <span>Длина, см</span>
                  <input
                    className={styles.input}
                    inputMode="numeric"
                    value={lengthCm}
                    onChange={(e) =>
                      setLengthCm(e.target.value.replace(/[^\d]/g, ""))
                    }
                    placeholder="20"
                  />
                </label>
                <label className={styles.dimField}>
                  <span>Ширина, см</span>
                  <input
                    className={styles.input}
                    inputMode="numeric"
                    value={widthCm}
                    onChange={(e) =>
                      setWidthCm(e.target.value.replace(/[^\d]/g, ""))
                    }
                    placeholder="15"
                  />
                </label>
                <label className={styles.dimField}>
                  <span>Высота, см</span>
                  <input
                    className={styles.input}
                    inputMode="numeric"
                    value={heightCm}
                    onChange={(e) =>
                      setHeightCm(e.target.value.replace(/[^\d]/g, ""))
                    }
                    placeholder="10"
                  />
                </label>
              </div>
            </div>

            <GalleryField
              existingImages={existingImages}
              removedImages={removedImages}
              onRemoveExisting={(url) =>
                setRemovedImages((prev) => new Set(prev).add(url))
              }
              newFiles={newFiles}
              onChangeNewFiles={setNewFiles}
            />

            {error && <p className={styles.error}>{error}</p>}

            <button
              className={styles.submitBtn}
              onClick={() => void submit()}
              disabled={saving}
            >
              {saving
                ? mode === "edit"
                  ? "Сохраняем…"
                  : "Добавляем…"
                : mode === "edit"
                  ? "Сохранить изменения"
                  : "Добавить товар"}
            </button>
    </>
  );
}

/* Категории приезжают из mobx-стора — форма обязана быть observer,
   иначе чипы категорий не отрисуются при поздней загрузке каталога. */
const ObservedProductForm = observer(ProductForm);

export const ProductFormSheet = observer(function ProductFormSheet({
  open,
  onClose,
  onDone,
  mode = "create",
  initialProduct,
}: ProductSheetProps) {
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      ariaLabel={mode === "edit" ? "Редактирование товара" : "Добавление товара"}
      className={styles.sheet}
      zIndex={100}
    >
      {open && (
        <ObservedProductForm
          key={mode === "edit" ? `edit-${initialProduct?.id}` : "create"}
          onClose={onClose}
          onDone={onDone}
          mode={mode}
          initialProduct={initialProduct}
        />
      )}
    </ModalSheet>
  );
});
