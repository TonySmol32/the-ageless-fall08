import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { resolveFile } from "../engine/assets";
import type { PhoneState } from "../engine/runtime";
import { sfx } from "./audio";

/**
 * Старый кнопочный телефон в руке Аркадия (спрайт phone_hand) + «живой» экран.
 *
 * Спрайт 720×1280. Экран телефона на нём — слегка повёрнутый четырёхугольник, поэтому
 * содержимое экрана рисуется обычным HTML и проецируется на него через matrix3d
 * (гомография по четырём углам). Эффект старого ЖК: пиксельная сетка, зеленоватая
 * подсветка, остаточное изображение, мерцание, бегущая полоса обновления, блик стекла.
 */

const IMG_W = 720;
const IMG_H = 1280;
/** углы экрана на спрайте (px спрайта): левый-верхний, правый-верхний, правый-нижний, левый-нижний */
const QUAD: [number, number][] = [
  [354, 337],
  [520, 358],
  [502, 490],
  [339, 468],
];
const LCD_W = 168;
const LCD_H = 132;

/** положение и масштаб спрайта на сцене 1920×1080 */
const SCALE = 1.5;
const POS_X = 375;
const POS_Y = -200;

/** клавиши на спрайте (центр и размер в px спрайта) */
const KEYS = {
  soft: { x: 337, y: 535, w: 52, h: 40 },
  up: { x: 409, y: 524, w: 46, h: 20 },
  mid: { x: 409, y: 548, w: 30, h: 24 },
  down: { x: 409, y: 573, w: 46, h: 20 },
};

/** гомография: прямоугольник w×h -> четырёхугольник (CSS matrix3d) */
function homography(w: number, h: number, q: [number, number][]): string {
  const src: [number, number][] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = q[i];
    A.push([x, y, 1, 0, 0, 0, -x * u, -y * u]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -x * v, -y * v]);
    b.push(v);
  }
  // метод Гаусса
  const n = 8;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  const [a, bb, c, d, e, f, g, hh] = x;
  return `matrix3d(${a},${d},0,${g},${bb},${e},0,${hh},0,0,1,0,${c},${f},0,1)`;
}

const LCD_TRANSFORM = homography(LCD_W, LCD_H, QUAD);

function Signal() {
  return (
    <span className="lcd-signal" aria-hidden>
      <i style={{ height: 3 }} />
      <i style={{ height: 6 }} />
      <i style={{ height: 9 }} />
      <i style={{ height: 12 }} />
    </span>
  );
}

function Battery() {
  return (
    <span className="lcd-battery" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

function Lcd({ phone, sel, onRow }: { phone: PhoneState; sel: number; onRow: (i: number) => void }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    setSec(0);
    if (phone.mode !== "call" || phone.status !== "talk") return;
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phone.mode, phone.status]);

  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");

  // окно прокрутки списка: 4 строки
  const ROWS = 4;
  const first = Math.max(0, Math.min(sel - (ROWS - 1), phone.items.length - ROWS));
  const visible = phone.items.slice(first, first + ROWS);

  return (
    <div className="lcd" style={{ width: LCD_W, height: LCD_H, transform: LCD_TRANSFORM }}>
      <div className="lcd-body">
        <div className="lcd-status">
          <Signal />
          <span className="lcd-clock">09:03</span>
          <Battery />
        </div>

        {phone.mode === "list" && (
          <>
            <div className="lcd-head">Контакты</div>
            <div className="lcd-rows">
              {visible.map((it, k) => {
                const i = first + k;
                return (
                  <div
                    key={it.id}
                    className={`lcd-row ${i === sel ? "on" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRow(i);
                    }}
                  >
                    <span className="lcd-num">{i + 1}.</span> {it.name}
                  </div>
                );
              })}
            </div>
            {phone.items.length > ROWS && (
              <div className="lcd-scroll">
                <i style={{ top: `${(sel / (phone.items.length - 1)) * 70}%` }} />
              </div>
            )}
          </>
        )}

        {phone.mode === "card" && (
          <div className="lcd-card">
            <div className="lcd-head">Контакт</div>
            <div className="lcd-name">{phone.items[0]?.name}</div>
            <div className="lcd-sub">{phone.items[0]?.sub}</div>
          </div>
        )}

        {phone.mode === "call" && (
          <div className="lcd-card">
            <div className="lcd-head">{phone.status === "end" ? "Вызов окончен" : phone.status === "ring" ? "Вызов" : "Разговор"}</div>
            <div className="lcd-name">{phone.title}</div>
            <div className="lcd-sub">{phone.sub}</div>
            <div className="lcd-time">
              {phone.status === "ring" ? (
                <>
                  Соединение<span className="lcd-dots" />
                </>
              ) : phone.status === "talk" ? (
                `${mm}:${ss}`
              ) : (
                "Отбой"
              )}
            </div>
          </div>
        )}

        <div className="lcd-soft">
          <span>{phone.pending ? "Вызов" : ""}</span>
          <span>{phone.mode === "list" && phone.pending ? "▲▼" : ""}</span>
        </div>
      </div>
      <div className="lcd-sweep" />
      <div className="lcd-glass" />
    </div>
  );
}

function Key({ k, onClick, hot, label }: { k: keyof typeof KEYS; onClick: () => void; hot: boolean; label: string }) {
  const r = KEYS[k];
  const st: CSSProperties = { left: r.x - r.w / 2, top: r.y - r.h / 2, width: r.w, height: r.h };
  return (
    <button
      className={`ph-key ${hot ? "hot" : ""}`}
      style={st}
      aria-label={label}
      title={label}
      onMouseEnter={sfx.hover}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    />
  );
}

export function PhoneLayer({ phone, onAct }: { phone: PhoneState; onAct: (i: number) => void }) {
  const src = useMemo(() => resolveFile("phone_hand")?.src, []);
  const [sel, setSel] = useState(phone.index);
  const pending = phone.pending;
  const list = phone.mode === "list";
  const n = phone.items.length;

  const move = (d: number) => {
    if (!pending || !list || n < 2) return;
    sfx.keypress();
    setSel((s) => (s + d + n) % n);
  };
  const dial = () => {
    if (!pending) return;
    sfx.confirm();
    onAct(list ? sel : 0);
  };

  // клавиатура: ↑↓ — выбор, Enter / Пробел — вызов
  useEffect(() => {
    if (!pending) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp") move(-1);
      else if (e.key === "ArrowDown") move(1);
      else if (e.key === "Enter" || e.key === " ") dial();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  // гудки
  useEffect(() => {
    if (phone.mode !== "call" || phone.status !== "ring") return;
    sfx.ring();
    const t = setInterval(sfx.ring, 1300);
    return () => clearInterval(t);
  }, [phone.mode, phone.status]);

  const ringing = phone.mode === "call" && phone.status === "ring";
  const w = IMG_W * SCALE;
  const h = IMG_H * SCALE;
  const target = list ? phone.items[sel]?.name : phone.items[0]?.name;

  return (
    <div className={`phone-layer ${pending ? "is-pending" : ""}`}>
      <div className="phone-dim" />
      <div
        className="phone-pos"
        style={{
          left: `calc(var(--u) * ${POS_X}px)`,
          top: `calc(var(--u) * ${POS_Y}px)`,
          width: `calc(var(--u) * ${w}px)`,
          height: `calc(var(--u) * ${h}px)`,
        }}
      >
        <div className={`phone-sway ${ringing ? "ringing" : ""}`}>
          <div className="phone-rig" style={{ width: IMG_W, height: IMG_H, transform: `scale(calc(var(--u) * ${SCALE}))` }}>
            {src && <img src={src} className="phone-img" draggable={false} alt="" width={IMG_W} height={IMG_H} />}
            <Lcd
              phone={phone}
              sel={sel}
              onRow={(i) => {
                if (!pending) return;
                if (i === sel) dial();
                else {
                  sfx.keypress();
                  setSel(i);
                }
              }}
            />
            {pending && (
              <>
                <Key k="soft" label="Вызов" hot onClick={dial} />
                <Key k="mid" label="Вызов" hot={!list} onClick={dial} />
                {list && <Key k="up" label="Вверх" hot onClick={() => move(-1)} />}
                {list && <Key k="down" label="Вниз" hot onClick={() => move(1)} />}
              </>
            )}
          </div>
        </div>
      </div>

      {pending && (
        <div className="phone-hud">
          <button
            className="vr-btn pointer-events-auto phone-call-btn"
            style={{ fontSize: "max(14px, calc(var(--u) * 26px))" }}
            onMouseEnter={sfx.hover}
            onClick={(e) => {
              e.stopPropagation();
              dial();
            }}
          >
            <span>Позвонить: {target}</span>
          </button>
          <div className="phone-hint">{list ? "↑ ↓ — выбрать контакт · Enter — вызов" : "Enter — вызов"}</div>
        </div>
      )}
    </div>
  );
}
