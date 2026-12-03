import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

export interface Seg {
  text: string;
  b?: boolean;
  i?: boolean;
  u?: boolean;
  s?: boolean;
  color?: string;
  size?: number;
}

const BLACKS = new Set(["#000", "#000000", "black"]);

/** Разбор Ren'Py-тегов {b} {i} {color=#fff} {size=40} ... в плоский список фрагментов. */
export function parseRich(src: string, dropBlack = true): Seg[] {
  const segs: Seg[] = [];
  const st = { b: 0, i: 0, u: 0, s: 0 };
  const colors: string[] = [];
  const sizes: number[] = [];
  let buf = "";
  const flush = () => {
    if (!buf) return;
    segs.push({
      text: buf,
      b: st.b > 0 || undefined,
      i: st.i > 0 || undefined,
      u: st.u > 0 || undefined,
      s: st.s > 0 || undefined,
      color: colors[colors.length - 1],
      size: sizes[sizes.length - 1],
    });
    buf = "";
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "{") {
      if (src[i + 1] === "{") {
        buf += "{";
        i++;
        continue;
      }
      const end = src.indexOf("}", i);
      if (end < 0) {
        buf += c;
        continue;
      }
      const tag = src.slice(i + 1, end);
      i = end;
      flush();
      const [name, val] = tag.split("=");
      switch (name) {
        case "b":
        case "i":
        case "u":
        case "s":
          st[name]++;
          break;
        case "/b":
        case "/i":
        case "/u":
        case "/s":
          st[name.slice(1) as "b"] = Math.max(0, st[name.slice(1) as "b"] - 1);
          break;
        case "color":
          colors.push(dropBlack && BLACKS.has((val ?? "").toLowerCase()) ? "" : val);
          break;
        case "/color":
          colors.pop();
          break;
        case "size":
          sizes.push(parseFloat(val));
          break;
        case "/size":
          sizes.pop();
          break;
        default:
          break; // w, p, nw, fast, clear, ...
      }
    } else buf += c;
  }
  flush();
  return segs.map((s) => (s.color === "" ? { ...s, color: undefined } : s));
}

export const plainLength = (segs: Seg[]) => segs.reduce((a, s) => a + s.text.length, 0);

export function RichText({ segs, count, scaleSize = false }: { segs: Seg[]; count?: number; scaleSize?: boolean }) {
  let left = count ?? Infinity;
  return (
    <>
      {segs.map((s, i) => {
        if (left <= 0) return null;
        const t = s.text.length <= left ? s.text : s.text.slice(0, left);
        left -= s.text.length;
        const style: CSSProperties = {};
        if (s.color) style.color = s.color;
        if (s.size) style.fontSize = scaleSize ? `calc(var(--u) * ${s.size}px)` : `${s.size}px`;
        const deco = [s.u ? "underline" : "", s.s ? "line-through" : ""].filter(Boolean).join(" ");
        if (deco) style.textDecoration = deco;
        if (s.b) style.fontWeight = 700;
        if (s.i) style.fontStyle = "italic";
        return (
          <span key={i} style={style}>
            {t}
          </span>
        );
      })}
    </>
  );
}

/** Эффект печатной машинки */
export function useTypewriter(total: number, cps: number, resetKey: string) {
  const [count, setCount] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (cps <= 0) {
      setCount(total);
      return;
    }
    setCount(0);
    const start = performance.now();
    const tick = (now: number) => {
      const n = Math.min(total, Math.floor(((now - start) / 1000) * cps));
      setCount(n);
      if (n < total) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, total, cps]);
  const finish = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setCount(total);
  }, [total]);
  return { count, done: count >= total, finish };
}
