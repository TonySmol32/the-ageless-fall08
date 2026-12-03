#!/usr/bin/env python3
"""
Чистка картинок в src/assets/img (WebP):
  * спрайты (RGBA)         — убирается светлая «окантовка» от белого фона (decontaminate),
                             срезается слабая дымка по краю, удаляются одиночные пиксели-«пылинки»;
  * маски интерактивных    — baked-in свечение и рваный край убираются, контур сглаживается,
    предметов                цвет берётся прямо из фона сцены (сам предмет больше не дублируется);
  * непрозрачные RGBA      — превращаются в RGB (убирается полупрозрачная 1px-рамка по периметру);
  * фоны                   — подчищаются «битые» крайние строки/столбцы.
Запуск:  python3 scripts/clean-images.py   (нужны pillow, numpy, scipy)
"""
import glob
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

IMG = os.path.join(os.path.dirname(__file__), "..", "src", "assets", "img")
P = lambda n: os.path.join(IMG, n + ".webp")

# предмет -> (фон сцены, закрытие, сигма сглаживания)
HOTSPOTS = {
    "garaj_vhod_okno": ("garaj_vhod", 3, 2.0),
    "plakat": ("room28_pc_off", 3, 2.0),
    "pcbutton": ("room28_pc_off", 22, 5.0),
    "podush": ("room28_pc_off", 4, 3.0),
    "holopos": ("kitchen28", 4, 2.5),
    "pizza": ("kitchen28", 4, 2.5),
    "plakat2": ("kitchen28", 3, 2.0),
    "hol28door": ("hol28cl", 3, 2.0),
    "pivas": ("hol28op", 4, 3.0),
    "musor": ("hol28op", 8, 5.0),
    "hol08door": ("hol08_closed", 3, 2.0),
    "tumba": ("room08", 4, 3.0),
    "odealo": ("room08", 5, 3.5),
    "komp": ("room08", 10, 5.0),
    "parkmarket_door": ("minimarket", 3, 2.0),
}
# предметы, которых нет на фоне: рисуются отдельно, как обычные спрайты
PASTED = {"zapiska1", "kalendar1"}
DUPES = {"larek1": "larek", "night_center": "city", "park": "background", "ostapark": "bus_stop", "parkmarket": "minimarket"}
SKIP = {"effect_screen"}


def load(n):
    return np.array(Image.open(P(n)).convert("RGBA"))


def save(n, arr, q=90):
    mode = "RGBA" if arr.shape[2] == 4 else "RGB"
    Image.fromarray(arr, mode).save(P(n), "WEBP", quality=q, method=6, alpha_quality=100)


def disk(r):
    y, x = np.ogrid[-r : r + 1, -r : r + 1]
    return x * x + y * y <= r * r


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- спрайты
def clean_sprite(n):
    arr = load(n)
    rgb = arr[..., :3]
    a = arr[..., 3].astype(np.float32) / 255.0
    if a.max() < 0.9:  # полупрозрачный предмет (kalendar1): нормализуем до плотного
        a = np.clip(a / a.max() * 1.02, 0, 1)
    # лёгкое сглаживание лесенки + срез дымки
    a = ndi.gaussian_filter(a, 0.55)
    a = np.clip((a - 0.14) / 0.86, 0, 1)
    a[a < 0.03] = 0
    # пылинки (1–6 px)
    lab, k = ndi.label(a > 0.05)
    if k:
        sizes = ndi.sum(np.ones_like(a), lab, range(1, k + 1))
        for i, s in enumerate(sizes):
            if s <= 6:
                a[lab == i + 1] = 0
    # decontaminate: цвет кромки берём из глубины предмета
    core = ndi.binary_erosion(a > 0.98, iterations=1)
    if core.sum() < 20:
        core = a > 0.5
    d, idx = ndi.distance_transform_edt(~core, return_indices=True)
    filled = rgb[idx[0], idx[1]]
    near = (d > 0) & (d <= 3)
    far_empty = (d > 3) & (a == 0)
    out = rgb.copy()
    out[near | far_empty] = filled[near | far_empty]
    res = np.dstack([out, np.round(a * 255).astype(np.uint8)])
    save(n, res, 90)
    return float((a > 0).mean())


# ----------------------------------------------------------------- маски
def clean_mask(n, bg, close_r, sigma):
    arr = load(n)
    m = arr[..., 3] >= 128
    lab, k = ndi.label(m)
    if k > 1:
        sizes = ndi.sum(m, lab, range(1, k + 1))
        keep = [i + 1 for i, s in enumerate(sizes) if s >= 0.06 * sizes.max()]
        m = np.isin(lab, keep)
    m = ndi.binary_fill_holes(m)
    pad = close_r + 2
    mp = np.pad(m, pad)
    mp = ndi.binary_closing(mp, structure=disk(close_r))
    mp = ndi.binary_opening(mp, structure=disk(max(2, close_r // 3)))
    mp = ndi.binary_fill_holes(mp)
    m = mp[pad:-pad, pad:-pad]
    g = ndi.gaussian_filter(m.astype(np.float32), sigma)
    a = smoothstep(0.5 - 0.18, 0.5 + 0.18, g)
    bgrgb = load(bg)[..., :3]
    res = np.dstack([bgrgb, np.round(a * 255).astype(np.uint8)])
    save(n, res, 80)


# ---------------------------------------------------------------- фоны
def fix_background(n):
    arr = load(n)
    opaque_rgba = arr[..., 3].min() < 255
    rgb = arr[..., :3].astype(np.float32)
    changed = opaque_rgba
    H, W = rgb.shape[:2]
    notes = []
    for side in "TBLR":
        v = {"T": lambda k: rgb[k], "B": lambda k: rgb[H - 1 - k], "L": lambda k: rgb[:, k], "R": lambda k: rgb[:, W - 1 - k]}[side]
        for width in (3, 2, 1):
            e = v(width - 1)  # самая «внутренняя» строка полосы
            outer = np.abs(v(0) - v(width)).mean()
            inner = np.abs(v(width) - v(width + 2)).mean() + 0.6
            lum = abs(v(0).mean() - v(width + 2).mean())
            if outer > 3.2 * inner and lum > 7:
                src = v(width)
                for k in range(width):
                    if side == "T":
                        rgb[k] = src
                    elif side == "B":
                        rgb[H - 1 - k] = src
                    elif side == "L":
                        rgb[:, k] = src
                    else:
                        rgb[:, W - 1 - k] = src
                notes.append(f"{side}{width}")
                changed = True
                break
    if changed:
        save(n, np.clip(rgb, 0, 255).astype(np.uint8), 88)
    return notes, opaque_rgba


def main():
    names = sorted(os.path.basename(f)[:-5] for f in glob.glob(P("*")))
    for d in DUPES:
        if os.path.exists(P(d)):
            os.remove(P(d))
            print("dupe removed:", d)
    for n in names:
        if n in DUPES or n in SKIP:
            continue
        im = Image.open(P(n))
        if im.mode != "RGBA":
            if im.size[0] >= 1600:
                notes, _ = fix_background(n)
                if notes:
                    print("edge fixed", n, notes)
            continue
        a = np.array(im)[..., 3]
        if n in HOTSPOTS:
            bg, c, s = HOTSPOTS[n]
            clean_mask(n, bg, c, s)
            print("mask", n)
        elif a.min() >= 200 and (a < 255).mean() < 0.01:
            notes, _ = fix_background(n)  # сохраняет как RGB
            print("rgba->rgb", n, notes)
        else:
            frac = clean_sprite(n)
            print("sprite", n, "%.2f" % frac)


if __name__ == "__main__":
    sys.exit(main())
