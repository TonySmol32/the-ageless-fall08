/**
 * Упрощённый ATL (Animation & Transformation Language) из Ren'Py.
 * Поддерживается: zoom, xoffset, yoffset, alpha, pos, linear/ease/easein/easeout,
 * pause, repeat, choice, а также shader-эффекты (через сопоставление с CSS-эффектами).
 */
import type { RawNode } from "./parser";

export interface AtlProps {
  zoom?: number;
  xoffset?: number;
  yoffset?: number;
  alpha?: number;
  px?: number;
  py?: number;
}
export interface AtlStep {
  kind: "step";
  dur: number;
  ease: "linear" | "ease" | "in" | "out";
  props: AtlProps;
}
export type AtlItem =
  | AtlStep
  | { kind: "choice"; options: AtlItem[][] }
  | { kind: "repeat"; times: number | "inf" };

export interface AtlSpec {
  items: AtlItem[];
  /** CSS-эффекты, заменяющие шейдеры Ren'Py */
  fx: string[];
}

export interface ResolvedAtl {
  steps: AtlStep[];
  repeat: number | "inf";
  fx: string[];
}

const SHADER_FX: Record<string, string> = {
  "akumo.crt": "crt",
  "custom.old_film": "film",
  "custom.old_film2": "film-light",
  "custom.glow_outline": "glow",
};

const PROP_RE = /([A-Za-z_]\w*)\s+(\([^)]*\)|"[^"]*"|\S+)/g;

function num(v: string): number {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function parseProps(rest: string, spec: { fx: string[] }): AtlProps {
  const props: AtlProps = {};
  let m: RegExpExecArray | null;
  PROP_RE.lastIndex = 0;
  while ((m = PROP_RE.exec(rest))) {
    const [, k, v] = m;
    switch (k) {
      case "zoom":
        props.zoom = num(v);
        break;
      case "xoffset":
        props.xoffset = num(v);
        break;
      case "yoffset":
        props.yoffset = num(v);
        break;
      case "alpha":
        props.alpha = num(v);
        break;
      case "pos": {
        const t = v.replace(/[()]/g, "").split(",").map(num);
        props.px = t[0];
        props.py = t[1];
        break;
      }
      case "shader": {
        const name = v.replace(/["']/g, "");
        spec.fx.push(SHADER_FX[name] ?? "film");
        break;
      }
      default:
        break;
    }
  }
  return props;
}

function parseItems(nodes: RawNode[], spec: { fx: string[] }): AtlItem[] {
  const items: AtlItem[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const text = n.text.trim();
    let m: RegExpMatchArray | null;
    if (text === "choice:" || /^choice\b.*:$/.test(text)) {
      const options: AtlItem[][] = [parseItems(n.children, spec)];
      while (i + 1 < nodes.length && /^choice\b.*:$/.test(nodes[i + 1].text.trim())) {
        i++;
        options.push(parseItems(nodes[i].children, spec));
      }
      items.push({ kind: "choice", options });
    } else if ((m = text.match(/^repeat(?:\s+(\d+))?$/))) {
      items.push({ kind: "repeat", times: m[1] ? parseInt(m[1], 10) : "inf" });
    } else if ((m = text.match(/^(linear|ease|easein|easeout)\s+([\d.]+)\s+(.*)$/))) {
      const ease = m[1] === "linear" ? "linear" : m[1] === "ease" ? "ease" : m[1] === "easein" ? "out" : "in";
      items.push({ kind: "step", dur: num(m[2]), ease, props: parseProps(m[3], spec) });
    } else if ((m = text.match(/^pause\s+([\d.]+)$/))) {
      items.push({ kind: "step", dur: num(m[1]), ease: "linear", props: {} });
    } else if (/^(mesh|shader|u_\w+|anchor|xanchor|yanchor|xalign|yalign|xpos|ypos|align)\b/.test(text)) {
      if (text.startsWith("shader")) parseProps(text, spec);
      if (/^(yanchor\s+1|yalign\s+1|anchor\s*\(\s*[\d.]+\s*,\s*1\.0?\s*\))/.test(text)) spec.fx.push("origin-bottom");
    } else if (/^xanchor\s+[\d.]+\s+xpos|^yanchor\s+1/.test(text)) {
      if (/yanchor\s+1/.test(text)) spec.fx.push("origin-bottom");
    } else {
      const props = parseProps(text, spec);
      if (Object.keys(props).length) items.push({ kind: "step", dur: 0, ease: "linear", props });
    }
  }
  return items;
}

export function parseAtl(nodes: RawNode[]): AtlSpec {
  const spec: AtlSpec = { items: [], fx: [] };
  spec.items = parseItems(nodes, spec);
  return spec;
}

/** Из строки "xoffset 0\n ease 0.1 ..." (inline) — используется редко */
export function resolveAtl(spec: AtlSpec, rnd: () => number): ResolvedAtl {
  const steps: AtlStep[] = [];
  let repeat: number | "inf" = 1;
  const walk = (items: AtlItem[]) => {
    for (const it of items) {
      if (it.kind === "step") steps.push(it);
      else if (it.kind === "choice") walk(it.options[Math.floor(rnd() * it.options.length)]);
      else if (it.kind === "repeat") repeat = it.times;
    }
  };
  walk(spec.items);
  return { steps, repeat, fx: spec.fx };
}

export interface AnimKeyframe {
  offset: number;
  easing: string;
  transform: string;
  opacity: number;
}

/** Преобразует ATL в ключевые кадры Web Animations API. u — пикселей на 1 «пиксель» 1920x1080. */
export function atlToKeyframes(r: ResolvedAtl, u: number): { frames: AnimKeyframe[]; duration: number } | null {
  const total = r.steps.reduce((a, s) => a + s.dur, 0);
  if (total <= 0) return null;
  const cur = { zoom: 1, xoffset: 0, yoffset: 0, alpha: 1, px: 0.5, py: 0.5 };
  const snap = (easing: string, t: number): AnimKeyframe => ({
    offset: Math.min(1, t / total),
    easing,
    transform: `translate(calc(${(cur.px - 0.5) * 100}% + ${cur.xoffset * u}px), calc(${(cur.py - 0.5) * 100}% + ${
      cur.yoffset * u
    }px)) scale(${cur.zoom})`,
    opacity: cur.alpha,
  });
  const apply = (p: AtlProps) => {
    if (p.zoom !== undefined) cur.zoom = p.zoom;
    if (p.xoffset !== undefined) cur.xoffset = p.xoffset;
    if (p.yoffset !== undefined) cur.yoffset = p.yoffset;
    if (p.alpha !== undefined) cur.alpha = p.alpha;
    if (p.px !== undefined) cur.px = p.px;
    if (p.py !== undefined) cur.py = p.py;
  };
  // начальное состояние: все мгновенные шаги до первого шага с длительностью
  let idx = 0;
  while (idx < r.steps.length && r.steps[idx].dur === 0) {
    apply(r.steps[idx].props);
    idx++;
  }
  const frames: AnimKeyframe[] = [];
  let t = 0;
  // «linear» из Ren'Py даёт механичное движение: плавные наезды и покачивания смягчаем
  // синусоидальным easing, а быстрые встряски (< 0.3 c) оставляем линейными.
  const SMOOTH = "cubic-bezier(0.37, 0, 0.63, 1)";
  const easingOf = (e: AtlStep["ease"], dur: number) =>
    e === "linear" ? (dur >= 0.3 ? SMOOTH : "linear") : e === "ease" ? SMOOTH : e === "in" ? "ease-in" : "ease-out";
  let pendingEase = "linear";
  frames.push(snap("linear", 0));
  for (; idx < r.steps.length; idx++) {
    const s = r.steps[idx];
    frames[frames.length - 1].easing = easingOf(s.ease, s.dur);
    pendingEase = easingOf(s.ease, s.dur);
    apply(s.props);
    t += s.dur;
    frames.push(snap(pendingEase, t));
  }
  frames[frames.length - 1].easing = "linear";
  return { frames, duration: total * 1000 };
}
