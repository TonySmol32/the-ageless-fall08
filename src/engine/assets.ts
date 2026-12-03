/** Все изображения (WebP) вшиваются в сборку. Ключ — нормализованное имя файла. */
const modules = import.meta.glob("../assets/img/*.webp", { eager: true, query: "?url", import: "default" }) as Record<
  string,
  string
>;

export const ASSETS: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  const key = path.split("/").pop()!.replace(/\.webp$/, "");
  ASSETS[key] = url;
}

export function assetKey(file: string): string {
  return file
    .replace(/\.(png|jpg|jpeg|webp)$/i, "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

/** Отсутствующие в папке images файлы подменяются похожими (с CSS-фильтром). */
const FALLBACKS: Record<string, { key: string; fx?: string }> = {
  sanctuary_sunset: { key: "sanctuary", fx: "sunset" },
  sveta_billboard: { key: "sveta_posters" },
  l_smoke1: { key: "l_normal" },
  l_smoke2: { key: "l_normal" },
};

export interface ResolvedFile {
  src: string;
  fx?: string;
}

const warned = new Set<string>();

export function resolveFile(file: string): ResolvedFile | null {
  const k = assetKey(file);
  if (ASSETS[k]) return { src: ASSETS[k] };
  const fb = FALLBACKS[k];
  if (fb && ASSETS[fb.key]) return { src: ASSETS[fb.key], fx: fb.fx };
  if (!warned.has(k)) {
    warned.add(k);
    console.warn(`[assets] нет файла для «${file}» (ключ ${k})`);
  }
  return null;
}

const cache = new Map<string, HTMLImageElement>();

/** Предзагрузка + декодирование, чтобы смена сцены не мигала. */
export function preload(src: string): Promise<void> {
  if (cache.has(src)) return Promise.resolve();
  const img = new Image();
  img.src = src;
  cache.set(src, img);
  if (cache.size > 40) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  return img.decode ? img.decode().catch(() => undefined) : Promise.resolve();
}

/** Маска прозрачности для hit-test интерактивных предметов */
const masks = new Map<string, Promise<{ w: number; h: number; data: Uint8ClampedArray }>>();
export function getMask(src: string) {
  let p = masks.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const w = 480;
        const h = Math.round((img.naturalHeight / img.naturalWidth) * w);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ w, h, data: ctx.getImageData(0, 0, w, h).data });
      };
      img.onerror = reject;
      img.src = src;
    });
    masks.set(src, p);
  }
  return p;
}

const REVERSE = new Map<string, string>();
for (const [k, v] of Object.entries(ASSETS)) REVERSE.set(v, k);
/** ключ ассета по его URL (для миниатюр сохранений) */
export const keyOfSrc = (src?: string) => (src ? REVERSE.get(src) ?? null : null);
