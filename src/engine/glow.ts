/**
 * Подсветка интерактивных предметов (замена шейдера glow_outline из Ren'Py).
 *
 * Раньше поверх сцены накладывалась вторая полноразмерная картинка предмета с CSS drop-shadow
 * (тяжёлый фильтр, который к тому же пересчитывался каждый кадр анимации). Теперь контур
 * строится один раз из альфа-маски предмета прямо на canvas: тонкая кромка + мягкое гало
 * СНАРУЖИ предмета. Сам предмет не перерисовывается, поэтому он не «мылится» и не двоится,
 * а анимируется только opacity (дёшево для GPU).
 */

export interface HotspotData {
  /** маска для hit-test (480 px по ширине) */
  w: number;
  h: number;
  data: Uint8ClampedArray;
  /** готовые кадры подсветки */
  idle: ImageData;
  hot: ImageData;
}

const GW = 800;

/** Быстрое гауссоподобное размытие: три прохода box-blur по каждой оси. */
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const a = Float32Array.from(src);
  const b = new Float32Array(src.length);
  const box = (inp: Float32Array, out: Float32Array, horizontal: boolean) => {
    const len = horizontal ? w : h;
    const lines = horizontal ? h : w;
    const stride = horizontal ? 1 : w;
    const win = 2 * r + 1;
    for (let l = 0; l < lines; l++) {
      const base = horizontal ? l * w : l;
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += inp[base + Math.min(len - 1, Math.max(0, i)) * stride];
      for (let i = 0; i < len; i++) {
        out[base + i * stride] = acc / win;
        const add = Math.min(len - 1, i + r + 1);
        const sub = Math.max(0, i - r);
        acc += inp[base + add * stride] - inp[base + sub * stride];
      }
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    box(a, b, true);
    box(b, a, false);
  }
  return a;
}

function paint(
  A: Float32Array,
  w: number,
  h: number,
  rimCol: [number, number, number],
  haloCol: [number, number, number],
  rimK: number,
  haloK: number,
  innerCol: [number, number, number] | null,
  innerK: number,
  tight: Float32Array,
  wide: Float32Array,
): ImageData {
  const out = new ImageData(w, h);
  const d = out.data;
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    const outside = 1 - a;
    const aRim = Math.min(1, tight[i] * 2.4) * outside * rimK;
    const aHalo = Math.min(1, wide[i] * 1.9) * outside * haloK;
    const aIn = innerCol ? a * innerK : 0;
    const t = 1 - (1 - aRim) * (1 - aHalo) * (1 - aIn);
    if (t < 0.004) continue;
    const wr = aRim;
    const wh = aHalo * (1 - aRim);
    const wi = aIn * (1 - aRim) * (1 - aHalo);
    const s = wr + wh + wi || 1;
    const ic = innerCol ?? [0, 0, 0];
    d[i * 4] = (rimCol[0] * wr + haloCol[0] * wh + ic[0] * wi) / s;
    d[i * 4 + 1] = (rimCol[1] * wr + haloCol[1] * wh + ic[1] * wi) / s;
    d[i * 4 + 2] = (rimCol[2] * wr + haloCol[2] * wh + ic[2] * wi) / s;
    d[i * 4 + 3] = Math.round(t * 255);
  }
  return out;
}

export function buildHotspot(img: HTMLImageElement): HotspotData {
  // hit-test маска
  const mw = 480;
  const mh = Math.round((img.naturalHeight / img.naturalWidth) * mw);
  const mc = document.createElement("canvas");
  mc.width = mw;
  mc.height = mh;
  const mctx = mc.getContext("2d", { willReadFrequently: true })!;
  mctx.drawImage(img, 0, 0, mw, mh);
  const mdata = mctx.getImageData(0, 0, mw, mh).data;

  // альфа в разрешении подсветки
  const gw = GW;
  const gh = Math.round((img.naturalHeight / img.naturalWidth) * gw);
  const gc = document.createElement("canvas");
  gc.width = gw;
  gc.height = gh;
  const gctx = gc.getContext("2d", { willReadFrequently: true })!;
  gctx.drawImage(img, 0, 0, gw, gh);
  const px = gctx.getImageData(0, 0, gw, gh).data;
  const A = new Float32Array(gw * gh);
  for (let i = 0; i < A.length; i++) A[i] = px[i * 4 + 3] / 255;

  const tight = blur(A, gw, gh, 2);
  const wide = blur(A, gw, gh, 9);

  const idle = paint(A, gw, gh, [255, 236, 196], [255, 150, 70], 0.9, 0.5, null, 0, tight, wide);
  const hot = paint(A, gw, gh, [255, 255, 255], [111, 233, 255], 1, 0.9, [170, 240, 255], 0.2, tight, wide);
  return { w: mw, h: mh, data: mdata, idle, hot };
}
