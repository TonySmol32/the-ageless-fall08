#!/usr/bin/env bash
# Конвертация PNG из Ren'Py (папка images) в WebP для src/assets/img.
# Использование:  bash scripts/convert-images.sh путь/к/images
# Имена нормализуются: "L normal.png" -> l_normal.webp, "Garaj-Vhod.png" -> garaj_vhod.webp
set -e
SRC="${1:?укажите папку с PNG}"
OUT="$(dirname "$0")/../src/assets/img"
mkdir -p "$OUT"
for f in "$SRC"/*.png; do
  b=$(basename "$f" .png | tr 'A-Z' 'a-z' | sed -E 's/[ -]+/_/g')
  convert "$f" -resize 1600x900 -strip -define webp:method=5 -quality 76 "$OUT/$b.webp"
  echo "$b.webp"
done
