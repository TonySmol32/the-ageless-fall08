# Нестареющая осень (The Ageless Fall 08) — браузерная версия

Порт визуальной новеллы с Ren'Py на **React + TypeScript + Vite + Tailwind**.
Игра исполняет **ваши оригинальные `.rpy`-файлы** (`story_src/`) через встроенный интерпретатор,
поэтому сценарий можно продолжать писать на привычном Ren'Py-синтаксисе.

## Как продолжать
1. Положите новый файл, например `story_src/day3.rpy`, — он подхватится автоматически
   (`script.rpy` всегда грузится первым, остальные — по алфавиту).
2. Новые картинки: `bash scripts/convert-images.sh путь/к/images` (PNG → WebP в `src/assets/img`).
   Имена файлов нормализуются в нижний регистр, пробелы и дефисы → `_`.
3. `npm run build` → `dist/index.html` (один самодостаточный файл).

## Что поддерживается из Ren'Py
`label` (с параметрами) · `jump` · `call` (с аргументами) · `call screen` · `return` · `menu` (с `if`) ·
`if/elif/else` · `$` и `python:` (for/if, `renpy.say/show/pause/random`) · `define/default` · `image` (в т.ч. анимации) ·
`scene/show/hide` + `at` + `with` (`dissolve`, `Dissolve(n)`, `fade`, `Fade(...)`, `flash`, `vpunch`, `hpunch`) ·
`transform` (ATL: zoom/offset/alpha/pos, linear/ease, repeat, choice) · `screen` с `imagebutton`/`textbutton`/`if`/`hbox` ·
`scene expression` · интерполяция `[var]` · теги `{b} {i} {color} {size}`.
Консоль браузера покажет предупреждения, если встретится что-то неподдерживаемое.

## Замены решений из Ren'Py
| Было | Стало |
|---|---|
| Шейдер `old_film` / `old_film2` | Canvas-зерно, пылинки, царапины + CSS-эффекты (`old_film_light`) |
| Шейдер `akumo.crt` | CSS: развёртка, RGB-сдвиг, виньетка, мерцание |
| Шейдер `glow_outline` (мигающая подсветка предметов) | Пульсирующее свечение, при наведении — голубое «VR»; hit-test по альфа-маске |
| `renpy.movie_cutscene("sveta.webm")` | Заставка «видеовставка» (файла видео в папке не было) |
| Сохранения Ren'Py | Детерминированный «реплей»: seed + ответы игрока. Работает и для «Назад» |

## Отсутствовали в папке images (подставлены заглушки)
`sanctuary_sunset` → `sanctuary` с закатным фильтром · `sveta_billboard` → `sveta_posters` ·
`L smoke1/2` → `L normal`. Положите настоящие файлы — подхватятся сами.

Мини-игры Дня 2 остаются заглушками (как в вашем скрипте, `minigame_placeholder`); ассеты драки
(`arf_*`, `gopf_*`, `fist`, `shield`) уже лежат в `src/assets/img`.

## Управление
Клик / Пробел / Enter / → — далее · ← — назад · Esc или ПКМ — меню · H — скрыть интерфейс ·
A — авто · L — лог · Ctrl — пропуск · 1–9 — выбор.
