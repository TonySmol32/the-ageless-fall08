import { forwardRef, useEffect, useImperativeHandle, useMemo } from "react";
import type { View } from "../engine/runtime";
import { RichText, parseRich, plainLength, useTypewriter } from "./rich";
import { sfx } from "./audio";

export interface DialogueHandle {
  click: () => void;
}

/** Подгоняет тёмные цвета имён из Ren'Py под тёмный интерфейс */
export function nameColor(c?: string): string {
  const fallback = "#ffe2b0";
  if (!c || !/^#[0-9a-f]{3,8}$/i.test(c)) return fallback;
  let hex = c.slice(1);
  if (hex.length === 3) hex = hex.split("").map((x) => x + x).join("");
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max - min < 0.05) return l < 0.5 ? fallback : c;
  let h = 0;
  const d = max - min;
  const s = d / (1 - Math.abs(2 * l - 1));
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = Math.round(h * 60);
  if (h < 0) h += 360;
  if (l > 0.62) return c;
  return `hsl(${h} ${Math.max(45, Math.round(s * 100))}% 72%)`;
}

export const DialogueBox = forwardRef<
  DialogueHandle,
  {
    say: NonNullable<View["say"]>;
    cps: number;
    auto: boolean;
    skip: boolean;
    opacity: number;
    onAdvance: () => void;
  }
>(function DialogueBox({ say, cps, auto, skip, opacity, onAdvance }, ref) {
  const segs = useMemo(() => parseRich(say.text), [say.text]);
  const total = plainLength(segs);
  const { count, done, finish } = useTypewriter(total, skip ? 0 : cps, say.id + say.text);

  useImperativeHandle(
    ref,
    () => ({
      click: () => {
        if (!done) finish();
        else {
          sfx.advance();
          onAdvance();
        }
      },
    }),
    [done, finish, onAdvance],
  );

  useEffect(() => {
    if (!auto || !done) return;
    const t = setTimeout(onAdvance, 900 + total * 28);
    return () => clearTimeout(t);
  }, [auto, done, total, onAdvance]);

  const color = nameColor(say.color);
  return (
    <div className="dialogue-wrap" style={{ ["--dlg-op" as string]: opacity }}>
      <div className={`dialogue ${say.name ? "" : "narrator"}`}>
        <i className="corner tl" />
        <i className="corner tr" />
        <i className="corner bl" />
        <i className="corner br" />
        {say.name && (
          <div className="nameplate" style={{ ["--nc" as string]: color }}>
            <span className="dot" />
            {say.name}
          </div>
        )}
        <p className="dlg-text">
          <span className="dlg-ghost" aria-hidden>
            <RichText segs={segs} />
          </span>
          <span className="dlg-typed">
            <RichText segs={segs} count={count} />
          </span>
        </p>
        <div className={`next-arrow ${done ? "on" : ""}`} />
      </div>
    </div>
  );
});

export function Choices({
  caption,
  items,
  onChoose,
}: {
  caption?: string;
  items: { text: string; index: number }[];
  onChoose: (i: number) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= items.length) {
        sfx.confirm();
        onChoose(items[n - 1].index);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, onChoose]);

  return (
    <div className="choices" onClick={(e) => e.stopPropagation()}>
      <div className="choices-inner">
        {caption && <div className="choice-caption">{caption}</div>}
        {items.map((it, n) => (
          <button
            key={it.index}
            className="choice"
            style={{ animationDelay: `${n * 70}ms` }}
            onMouseEnter={sfx.hover}
            onClick={() => {
              sfx.confirm();
              onChoose(it.index);
            }}
          >
            <span className="choice-num">{n + 1}</span>
            <span className="choice-text">
              <RichText segs={parseRich(it.text)} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function QuickMenu(props: {
  auto: boolean;
  skip: boolean;
  canBack: boolean;
  onBack: () => void;
  onHistory: () => void;
  onAuto: () => void;
  onSkip: () => void;
  onSave: () => void;
  onLoad: () => void;
  onSettings: () => void;
  onMenu: () => void;
  onHide: () => void;
}) {
  const B = ({ label, on, active, disabled }: { label: string; on: () => void; active?: boolean; disabled?: boolean }) => (
    <button
      className={`qm-btn ${active ? "active" : ""}`}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        sfx.click();
        on();
      }}
    >
      {label}
    </button>
  );
  return (
    <div className="quick-menu" onClick={(e) => e.stopPropagation()}>
      <B label="Назад" on={props.onBack} disabled={!props.canBack} />
      <B label="Лог" on={props.onHistory} />
      <B label="Авто" on={props.onAuto} active={props.auto} />
      <B label="Пропуск" on={props.onSkip} active={props.skip} />
      <B label="Сохр." on={props.onSave} />
      <B label="Загр." on={props.onLoad} />
      <B label="Опции" on={props.onSettings} />
      <B label="Скрыть" on={props.onHide} />
      <B label="Меню" on={props.onMenu} />
    </div>
  );
}
