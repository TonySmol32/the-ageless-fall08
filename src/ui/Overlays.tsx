import { useEffect, useRef, useState, type ReactNode } from "react";
import { ASSETS } from "../engine/assets";
import type { HistoryEntry } from "../engine/runtime";
import { RichText, parseRich } from "./rich";
import { nameColor } from "./Dialogue";
import { Leaves } from "./Effects";
import { applyVolumes, sfx } from "./audio";
import { deleteSlot, formatTs, readSlot, SLOT_COUNT, type SaveSlot } from "./saves";
import { setSettings, useSettings } from "./settings";

export const GAME_TITLE = "Нестареющая осень";

// ---------------------------------------------------------------------------
// Титульный экран
// ---------------------------------------------------------------------------

export function TitleScreen({
  hasAuto,
  onNew,
  onContinue,
  onLoad,
  onSettings,
}: {
  hasAuto: boolean;
  onNew: () => void;
  onContinue: () => void;
  onLoad: () => void;
  onSettings: () => void;
}) {
  const items: { label: string; sub: string; on: () => void; show: boolean }[] = [
    { label: "Новая игра", sub: "START", on: onNew, show: true },
    { label: "Продолжить", sub: "RESUME", on: onContinue, show: hasAuto },
    { label: "Загрузить", sub: "LOAD", on: onLoad, show: true },
    { label: "Настройки", sub: "CONFIG", on: onSettings, show: true },
  ];
  return (
    <div className="title-screen">
      <div className="title-art" style={{ backgroundImage: `url(${ASSETS["lun_park1"] ?? ASSETS["park"]})` }} />
      <div className="title-grad" />
      <div className="vr-grid" />
      <Leaves />
      <div className="title-hud tl">
        <span className="blink-dot" /> VR-LINK // ONLINE
      </div>
      <div className="title-hud tr">СЕССИЯ 08 · ОСЕНЬ</div>
      <div className="title-content">
        <div className="title-kicker">визуальная новелла</div>
        <h1 className="title-logo" data-text={GAME_TITLE}>
          {GAME_TITLE}
        </h1>
        <div className="title-sub">
          <span>THE AGELESS FALL</span>
          <b>08</b>
        </div>
        <nav className="title-menu">
          {items
            .filter((i) => i.show)
            .map((i, n) => (
              <button
                key={i.label}
                className="title-btn"
                style={{ animationDelay: `${300 + n * 90}ms` }}
                onMouseEnter={sfx.hover}
                onClick={() => {
                  sfx.confirm();
                  i.on();
                }}
              >
                <span className="tb-sub">{i.sub}</span>
                <span className="tb-label">{i.label}</span>
              </button>
            ))}
        </nav>
      </div>
      <div className="title-foot">Прототип · День 1 — День 2 · клик / Пробел — далее · Esc — меню</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Общая «панель»
// ---------------------------------------------------------------------------

export function Panel({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-backdrop" onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      <div className={`panel ${wide ? "wide" : ""}`}>
        <i className="corner tl" />
        <i className="corner tr" />
        <i className="corner bl" />
        <i className="corner br" />
        <header className="panel-head">
          <div>
            <span className="panel-kicker">// SYSTEM</span>
            <h2>{title}</h2>
          </div>
          <button
            className="panel-close"
            onClick={() => {
              sfx.back();
              onClose();
            }}
          >
            ✕
          </button>
        </header>
        <div className="panel-body">{children}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Пауза
// ---------------------------------------------------------------------------

export function PauseMenu(props: {
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  onSettings: () => void;
  onHistory: () => void;
  onTitle: () => void;
}) {
  const rows: [string, () => void][] = [
    ["Продолжить", props.onResume],
    ["Сохранить", props.onSave],
    ["Загрузить", props.onLoad],
    ["История", props.onHistory],
    ["Настройки", props.onSettings],
    ["В главное меню", props.onTitle],
  ];
  return (
    <Panel title="Пауза" onClose={props.onResume}>
      <div className="pause-list">
        {rows.map(([l, f]) => (
          <button
            key={l}
            className="pause-btn"
            onMouseEnter={sfx.hover}
            onClick={() => {
              sfx.click();
              f();
            }}
          >
            {l}
          </button>
        ))}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Сохранения
// ---------------------------------------------------------------------------

export function SaveLoad({
  mode,
  onClose,
  onSave,
  onLoad,
  canSave,
}: {
  mode: "save" | "load";
  onClose: () => void;
  onSave: (id: string) => void;
  onLoad: (slot: SaveSlot) => void;
  canSave: boolean;
}) {
  const [tick, setTick] = useState(0);
  const ids = ["auto", ...Array.from({ length: SLOT_COUNT }, (_, i) => String(i + 1))];
  void tick;
  return (
    <Panel title={mode === "save" ? "Сохранить игру" : "Загрузить игру"} onClose={onClose} wide>
      <div className="slot-grid">
        {ids.map((id) => {
          const slot = readSlot(id);
          const isAuto = id === "auto";
          const disabled = mode === "save" ? !canSave || isAuto : !slot;
          return (
            <div key={id} className={`slot ${slot ? "" : "empty"} ${disabled ? "disabled" : ""}`}>
              <button
                className="slot-main"
                disabled={disabled}
                onMouseEnter={sfx.hover}
                onClick={() => {
                  sfx.confirm();
                  if (mode === "save") {
                    onSave(id);
                    setTick((t) => t + 1);
                  } else if (slot) onLoad(slot);
                }}
              >
                <div
                  className="slot-thumb"
                  style={slot?.bg && ASSETS[slot.bg] ? { backgroundImage: `url(${ASSETS[slot.bg]})` } : undefined}
                >
                  <span className="slot-id">{isAuto ? "АВТО" : `#${id}`}</span>
                </div>
                <div className="slot-info">
                  {slot ? (
                    <>
                      <div className="slot-ts">{formatTs(slot.ts)}</div>
                      <div className="slot-snippet">{slot.snippet}</div>
                    </>
                  ) : (
                    <div className="slot-snippet dim">— пусто —</div>
                  )}
                </div>
              </button>
              {slot && !isAuto && (
                <button
                  className="slot-del"
                  title="Удалить"
                  onClick={() => {
                    sfx.back();
                    deleteSlot(id);
                    setTick((t) => t + 1);
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Настройки
// ---------------------------------------------------------------------------

function Slider({
  label,
  value,
  min,
  max,
  step,
  fmt,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="set-row">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
      <em>{fmt ? fmt(value) : value}</em>
    </label>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="set-row toggle" onClick={() => { sfx.click(); onChange(!value); }}>
      <span>{label}</span>
      <i className={`switch ${value ? "on" : ""}`} />
    </button>
  );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  return (
    <Panel title="Настройки" onClose={onClose}>
      <div className="settings">
        <Slider
          label="Скорость текста"
          value={s.textSpeed}
          min={0}
          max={140}
          step={5}
          fmt={(v) => (v === 0 ? "мгновенно" : `${v} зн/с`)}
          onChange={(v) => setSettings({ textSpeed: v })}
        />
        <Slider
          label="Пауза в авто-режиме"
          value={s.autoDelay}
          min={0.5}
          max={4}
          step={0.1}
          fmt={(v) => `${v.toFixed(1)} с`}
          onChange={(v) => setSettings({ autoDelay: v })}
        />
        <Slider
          label="Прозрачность окна"
          value={s.dialogOpacity}
          min={0.4}
          max={1}
          step={0.02}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => setSettings({ dialogOpacity: v })}
        />
        <Slider
          label="Музыка"
          value={s.music}
          min={0}
          max={1}
          step={0.05}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => {
            setSettings({ music: v });
            applyVolumes();
          }}
        />
        <Slider label="Звуки" value={s.sfx} min={0} max={1} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setSettings({ sfx: v })} />
        <Toggle label="Плёночное зерно" value={s.grain} onChange={(v) => setSettings({ grain: v })} />
        <Toggle label="VR-оверлей (виньетка, сетка)" value={s.vr} onChange={(v) => setSettings({ vr: v })} />
        <Toggle label="Пропускать и непрочитанное" value={s.skipUnseen} onChange={(v) => setSettings({ skipUnseen: v })} />
        <div className="set-actions">
          <button
            className="pause-btn small"
            onClick={() => {
              sfx.click();
              if (document.fullscreenElement) void document.exitFullscreen();
              else void document.documentElement.requestFullscreen?.();
            }}
          >
            Полный экран
          </button>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// История
// ---------------------------------------------------------------------------

export function HistoryPanel({ entries, onClose }: { entries: HistoryEntry[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, []);
  return (
    <Panel title="История диалогов" onClose={onClose} wide>
      <div ref={ref} className="history">
        {entries.length === 0 && <div className="dim">Пока пусто.</div>}
        {entries.map((e, i) => (
          <div key={i} className="hist-row">
            <div className="hist-who" style={{ color: nameColor(e.color) }}>
              {e.name ?? ""}
            </div>
            <div className="hist-text">
              <RichText segs={parseRich(e.text)} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Конец демо / видеовставка
// ---------------------------------------------------------------------------

export function EndCard({ onTitle, onBack }: { onTitle: () => void; onBack: () => void }) {
  return (
    <div className="end-card">
      <Leaves count={26} />
      <div className="end-inner">
        <div className="title-kicker">// конец текущей версии</div>
        <h2 className="end-title">Продолжение следует…</h2>
        <p className="end-text">День 2 завершён. Дальше — День 3.</p>
        <div className="end-actions">
          <button className="title-btn" onClick={() => { sfx.click(); onBack(); }}>
            <span className="tb-sub">ROLLBACK</span>
            <span className="tb-label">Последняя реплика</span>
          </button>
          <button className="title-btn" onClick={() => { sfx.confirm(); onTitle(); }}>
            <span className="tb-sub">EXIT</span>
            <span className="tb-label">В главное меню</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function Cutscene({ name }: { name: string }) {
  return (
    <div className="cutscene">
      <div className="cut-bars" />
      <div className="cut-text">
        <span className="blink-dot" /> ВИДЕОВСТАВКА · {name}
        <small>синхронизация потока…</small>
      </div>
    </div>
  );
}
