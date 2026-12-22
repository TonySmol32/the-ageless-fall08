/**
 * Интерпретатор Ren'Py-скрипта.
 *
 * Сохранения и «назад» реализованы через детерминированное переигрывание:
 * состояние игры = seed генератора случайных чисел + список ответов игрока на все
 * интерактивные точки (реплики, меню, экраны). Переигрыш выполняется мгновенно.
 */
import { resolveAtl, type ResolvedAtl } from "./atl";
import { resolveFile, preload } from "./assets";
import type { LabelDef, Program, ScreenNode, Stmt } from "./parser";
import { exprToJs } from "./pyexpr";

// ---------------------------------------------------------------------------
// Публичные типы состояния (их рисует React)
// ---------------------------------------------------------------------------

export interface LayerState {
  tag: string;
  kind: "image" | "text" | "color";
  name: string;
  src?: string;
  frames?: { src: string; pause: number }[];
  /** процедурный свет (замена запечённого в кадры мерцания): сейчас только "monitor" */
  light?: "monitor";
  loop?: boolean;
  color?: string;
  text?: string;
  pos?: { x: number; y: number };
  anim: ResolvedAtl | null;
  fx: string[];
  seq: number;
}
export interface StageState {
  bg: LayerState | null;
  layers: LayerState[];
}
export interface TransitionSpec {
  kind: "dissolve" | "fade" | "flash" | "shake";
  dur: number;
  hold: number;
  out: number;
  color: string;
  axis: "x" | "y";
}
export interface ActiveTransition {
  id: number;
  spec: TransitionSpec;
  from: StageState;
}
export interface ResolvedNode {
  type: "image" | "text" | "box";
  idx?: number;
  src?: string;
  label?: string;
  props: Record<string, string>;
  children?: ResolvedNode[];
}
/** Старый кнопочный телефон поверх сцены (см. ui/Phone.tsx) */
export interface PhoneContact {
  id: string;
  name: string;
  sub: string;
}
export interface PhoneState {
  /** list — список контактов, card — один контакт, call — идёт вызов/разговор, off — экран погас */
  mode: "list" | "card" | "call" | "off";
  items: PhoneContact[];
  index: number;
  title: string;
  sub: string;
  /** ring — гудки, talk — разговор, end — вызов завершён */
  status: "ring" | "talk" | "end" | "";
  /** ждём нажатия игрока (кнопка вызова / выбор в списке) */
  pending: boolean;
}
export interface View {
  stage: StageState;
  phone: PhoneState | null;
  transition: ActiveTransition | null;
  say: { name: string | null; color?: string; italic: boolean; text: string; id: string } | null;
  menu: { caption?: string; items: { text: string; index: number }[] } | null;
  screen: { name: string; nodes: ResolvedNode[] } | null;
  clickToContinue: boolean;
  timed: boolean;
  cutscene: string | null;
  ended: boolean;
  /** увеличивается при каждом новом состоянии, чтобы UI мог сбрасывать эффекты */
  rev: number;
}
export interface HistoryEntry {
  name: string | null;
  color?: string;
  text: string;
}
export interface SaveData {
  seed: number;
  inputs: number[];
  kinds?: string;
}

// ---------------------------------------------------------------------------

type SceneStmt = Extract<Stmt, { k: "scene" | "show" }>;

class JumpSig {
  constructor(public target: string) {}
}
class ReturnSig {}
class Abort {}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...a: string[]
) => (...args: unknown[]) => Promise<unknown>;

class KW {
  constructor(public o: Record<string, unknown>) {}
}

const truthy = (v: unknown): boolean => {
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === "object" && !(v instanceof KW)) return true;
  return !!v;
};

const $py = {
  truthy,
  or: (a: unknown, b: () => unknown) => (truthy(a) ? a : b()),
  and: (a: unknown, b: () => unknown) => (truthy(a) ? b() : a),
  in: (a: unknown, b: unknown) => {
    if (Array.isArray(b)) return b.includes(a);
    if (typeof b === "string") return b.includes(String(a));
    if (b && typeof b === "object") return String(a) in (b as object);
    return false;
  },
  idx: (a: unknown, i: unknown) => {
    if (Array.isArray(a) || typeof a === "string") {
      const n = i as number;
      return (a as unknown[])[n < 0 ? (a as unknown[]).length + n : n];
    }
    return (a as Record<string, unknown>)[i as string];
  },
  iter: (a: unknown): unknown[] => {
    if (Array.isArray(a)) return a;
    if (typeof a === "string") return a.split("");
    if (a && typeof a === "object") return Object.keys(a);
    return [];
  },
  kw: (o: Record<string, unknown>) => new KW(o),
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHAR_GROUPS = ["nataha", "sveta", "sipa", "kislyi", "alina", "l"];
const groupOf = (tag: string) => {
  const p = tag.split(/[_ ]/)[0].toLowerCase();
  return CHAR_GROUPS.includes(p) ? p : tag;
};

export function parseTransition(src: string | undefined): TransitionSpec | null {
  if (!src) return null;
  const s = src.trim();
  if (s === "None") return null;
  const mk = (p: Partial<TransitionSpec>): TransitionSpec => ({
    kind: "dissolve",
    dur: 0.5,
    hold: 0,
    out: 0.5,
    color: "#000",
    axis: "y",
    ...p,
  });
  let m: RegExpMatchArray | null;
  if (s === "dissolve") return mk({ kind: "dissolve", dur: 0.5 });
  if (s === "fade") return mk({ kind: "fade", out: 0.5, hold: 0, dur: 1.0 });
  if (s === "flash") return mk({ kind: "flash", out: 0.05, dur: 0.2, color: "#fff" });
  if (s === "vpunch") return mk({ kind: "shake", dur: 0.28, axis: "y" });
  if (s === "hpunch") return mk({ kind: "shake", dur: 0.28, axis: "x" });
  if ((m = s.match(/^Dissolve\(\s*([\d.]+)/))) return mk({ kind: "dissolve", dur: parseFloat(m[1]) });
  if ((m = s.match(/^Fade\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:.*color\s*=\s*["']([^"']+)["'])?/))) {
    const out = parseFloat(m[1]);
    const hold = parseFloat(m[2]);
    const inn = parseFloat(m[3]);
    return mk({ kind: "fade", out, hold, dur: out + hold + inn, color: m[4] ?? "#000" });
  }
  return mk({ kind: "dissolve", dur: 0.4 });
}

interface ResolvedChar {
  name: string | null;
  color?: string;
  italic: boolean;
}

export class Engine {
  prog: Program;
  vars: Record<string, unknown> = {};
  private store: Record<string, unknown>;
  private rng: () => number = Math.random;
  private gen = 0;
  private seed = 1;
  private inputs: number[] = [];
  private kinds: string[] = [];
  private cursor = 0;
  private target = 0;
  private resolver: ((v: number) => void) | null = null;
  private skipTimer: (() => void) | null = null;
  private stage: StageState = { bg: null, layers: [] };
  private phone: PhoneState | null = null;
  private shown: StageState = { bg: null, layers: [] };
  private seqCounter = 0;
  private transId = 0;
  private rev = 0;
  private history: HistoryEntry[] = [];
  private listeners = new Set<() => void>();
  private fnCache = new Map<string, (...a: unknown[]) => unknown>();
  private afnCache = new Map<string, (...a: unknown[]) => Promise<unknown>>();
  view: View;
  fast = false;
  onPending?: (save: SaveData) => void;
  onMainMenu?: () => void;

  constructor(prog: Program) {
    this.prog = prog;
    this.store = {};
    this.view = this.blankView();
  }

  // ---- подписка -------------------------------------------------------------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getView = () => this.view;
  getHistory = () => this.history;

  private blankView(): View {
    return {
      stage: this.stage,
      phone: this.phone,
      transition: null,
      say: null,
      menu: null,
      screen: null,
      clickToContinue: false,
      timed: false,
      cutscene: null,
      ended: false,
      rev: this.rev,
    };
  }

  private publish(patch: Partial<View> = {}, keepShown = false) {
    this.view = { ...this.view, ...patch, stage: this.stage, phone: this.phone, rev: ++this.rev };
    if (!keepShown) this.shown = this.stage;
    this.listeners.forEach((l) => l());
  }

  private get replaying() {
    return this.cursor < this.target;
  }

  private check(gen = this.gen) {
    if (gen !== this.gen) throw new Abort();
  }

  // ---- запуск / перезапуск -----------------------------------------------------
  start(save?: SaveData) {
    this.gen++;
    const gen = this.gen;
    if (this.resolver) {
      const r = this.resolver;
      this.resolver = null;
      r(0);
    }
    this.skipTimer?.();
    this.seed = save?.seed ?? (Math.random() * 2 ** 31) | 0;
    this.rng = mulberry32(this.seed);
    this.inputs = save ? save.inputs.slice() : [];
    this.kinds = [];
    this.cursor = 0;
    this.target = this.inputs.length;
    this.history = [];
    this.stage = { bg: null, layers: [] };
    this.phone = null;
    this.shown = this.stage;
    this.view = this.blankView();
    this.initStore();
    void this.run(gen);
    this.publish();
  }

  stop() {
    this.gen++;
    this.resolver?.(0);
    this.resolver = null;
    this.skipTimer?.();
  }

  private async run(gen: number) {
    try {
      await this.runFrom("start", undefined, gen);
      this.check(gen);
      await this.ensureLoaded();
      this.publish({ ended: true, say: null, menu: null, screen: null, clickToContinue: false });
    } catch (e) {
      if (e instanceof Abort) return;
      console.error("[engine]", e);
    }
  }

  private initStore() {
    const base: Record<string, unknown> = {};
    for (const [k, c] of this.prog.characters) base[k] = { __char: k, ...c };
    for (const k of this.prog.transforms.keys()) base[k] = { __transform: k };
    this.store = base;
    this.vars = base;
    const $ = this.scope();
    for (const d of [...this.prog.defines, ...this.prog.defaults]) {
      try {
        base[d.name] = this.fn(d.js)($, $py);
      } catch (e) {
        console.warn("[define]", d.name, e);
      }
    }
  }

  private scope() {
    const B = this.builtins();
    const store = this.store;
    return new Proxy(store, {
      get: (t, k: string) => (k in t ? t[k] : (B as Record<string, unknown>)[k]),
      set: (t, k: string, v) => {
        t[k] = v;
        return true;
      },
    });
  }

  // ---- компиляция кода ------------------------------------------------------------
  private fn(js: string) {
    let f = this.fnCache.get(js);
    if (!f) {
      f = new Function("$", "$py", `return ${js}`) as (...a: unknown[]) => unknown;
      this.fnCache.set(js, f);
    }
    return f;
  }
  private afn(js: string) {
    let f = this.afnCache.get(js);
    if (!f) {
      f = new AsyncFunction("$", "$py", js);
      this.afnCache.set(js, f);
    }
    return f;
  }
  private evalJs(js: string): unknown {
    return this.fn(js)(this.scope(), $py);
  }
  private evalCond(js: string): boolean {
    try {
      return truthy(this.evalJs(js));
    } catch (e) {
      console.warn("[cond]", js, e);
      return false;
    }
  }

  private interp(text: string): string {
    if (!text.includes("[")) return text;
    return text.replace(/\[\[|\[([^\[\]]+)\]/g, (m, expr?: string) => {
      if (m === "[[") return "[";
      try {
        const v = this.evalJs(exprToJs(expr!));
        if (v === undefined || v === null) return m;
        return String(v);
      } catch {
        return m;
      }
    });
  }

  // ---- встроенные функции для Python-кода ---------------------------------------------
  private builtins() {
    const self = this;
    const kwOf = (args: unknown[]) => {
      const last = args[args.length - 1];
      return last instanceof KW ? last.o : {};
    };
    const pos = (args: unknown[]) => args.filter((a) => !(a instanceof KW));
    return {
      len: (x: unknown) => (x as { length: number }).length,
      str: (x: unknown) => (x === true ? "True" : x === false ? "False" : x === null ? "None" : String(x)),
      int: (x: unknown) => Math.trunc(Number(x)),
      float: (x: unknown) => Number(x),
      bool: (x: unknown) => truthy(x),
      abs: Math.abs,
      min: Math.min,
      max: Math.max,
      round: Math.round,
      list: (x: unknown) => $py.iter(x).slice(),
      range: (a: number, b?: number) => {
        const [s, e] = b === undefined ? [0, a] : [a, b];
        return Array.from({ length: Math.max(0, e - s) }, (_, i) => s + i);
      },
      enumerate: (x: unknown) => $py.iter(x).map((v, i) => [i, v]),
      Text: (...a: unknown[]) => ({ __text: self.interp(String(pos(a)[0])) }),
      Position: (...a: unknown[]) => ({ __pos: kwOf(a) }),
      Fade: () => null,
      Dissolve: () => null,
      renpy: {
        random: {
          choice: (l: unknown[]) => l[Math.floor(self.rng() * l.length)],
          randint: (a: number, b: number) => a + Math.floor(self.rng() * (b - a + 1)),
          random: () => self.rng(),
          shuffle: (l: unknown[]) => {
            for (let i = l.length - 1; i > 0; i--) {
              const j = Math.floor(self.rng() * (i + 1));
              [l[i], l[j]] = [l[j], l[i]];
            }
          },
        },
        say: (who: unknown, text: string) => self.say((who as { __char?: string } | null)?.__char ?? null, String(text), "py"),
        pause: (t?: number) => (t === undefined ? self.interact("pause", { clickToContinue: true }) : self.wait(t)),
        show: async (tag: string, ...a: unknown[]) => {
          const kw = kwOf(a);
          const what = kw.what as { __text?: string } | undefined;
          const atList = (kw.at_list as unknown[]) ?? [];
          if (what?.__text !== undefined) self.addTextLayer(tag, what.__text, atList);
        },
        hide: async (tag: string) => self.hideTag(tag),
        movie_cutscene: (file: string) => self.cutscene(String(file)),
        notify: async () => undefined,
        /** телефон: выбор контакта / нажатие «Вызов». Возвращает номер выбранного контакта. */
        phone_dial: (items: unknown, locked?: unknown, start?: unknown) =>
          self.phoneDial($py.iter(items).map(String), truthy(locked), Number(start ?? 0)),
        /** телефон: идёт вызов. status — ring | talk | end */
        phone_call: async (title: unknown, sub: unknown, status: unknown) => self.phoneCall(String(title), String(sub ?? ""), String(status ?? "talk")),
        phone_hide: async () => self.phoneHide(),
        jump: async (t: string) => {
          throw new JumpSig(t);
        },
      },
    };
  }

  // ---- интерактивные точки -----------------------------------------------------------
  private async interact(kind: string, patch: Partial<View>): Promise<number> {
    const gen = this.gen;
    this.check(gen);
    if (this.replaying) {
      const v = this.inputs[this.cursor];
      this.kinds[this.cursor] = kind;
      this.cursor++;
      return v;
    }
    await this.ensureLoaded();
    this.check(gen);
    this.view = { ...this.view, say: null, menu: null, screen: null, clickToContinue: false, timed: false };
    this.publish(patch);
    this.onPending?.(this.snapshot());
    const v = await new Promise<number>((res) => {
      this.resolver = res;
    });
    this.check(gen);
    this.inputs.push(v);
    this.kinds.push(kind);
    this.cursor++;
    return v;
  }

  snapshot(): SaveData {
    return { seed: this.seed, inputs: this.inputs.slice(), kinds: this.kinds.join(",") };
  }

  private respond(v: number) {
    const r = this.resolver;
    if (!r) return;
    this.resolver = null;
    this.view = { ...this.view, say: null, menu: null, screen: null, clickToContinue: false };
    r(v);
  }

  advance = () => {
    if (this.view.timed) return this.skipWait();
    if (this.view.say || this.view.clickToContinue) this.respond(0);
  };
  choose = (i: number) => {
    if (this.view.menu) this.respond(i);
  };
  activate = (i: number) => {
    if (this.view.screen) this.respond(i);
  };
  skipWait = () => this.skipTimer?.();

  get canRollback() {
    return this.kinds.slice(0, this.cursor).includes("say");
  }

  rollback = () => {
    if (!this.resolver) return;
    let j = this.cursor - 1;
    while (j >= 0 && this.kinds[j] !== "say") j--;
    if (j < 0) return;
    this.start({ seed: this.seed, inputs: this.inputs.slice(0, j) });
  };

  private async wait(sec: number) {
    const gen = this.gen;
    this.check(gen);
    if (this.replaying || this.fast || sec <= 0) return;
    await this.ensureLoaded();
    this.check(gen);
    this.publish({ timed: true, say: null });
    await new Promise<void>((res) => {
      const t = setTimeout(res, sec * 1000);
      this.skipTimer = () => {
        clearTimeout(t);
        res();
      };
    });
    this.skipTimer = null;
    this.check(gen);
    this.view = { ...this.view, timed: false };
  }

  private async transition(spec: TransitionSpec | null) {
    if (!spec) return;
    const gen = this.gen;
    if (this.replaying || this.fast) {
      this.shown = this.stage;
      return;
    }
    await this.ensureLoaded();
    this.check(gen);
    const from = this.shown;
    this.publish({ transition: { id: ++this.transId, spec, from }, say: null, timed: true }, true);
    await new Promise<void>((res) => {
      const t = setTimeout(res, spec.dur * 1000);
      this.skipTimer = () => {
        clearTimeout(t);
        res();
      };
    });
    this.skipTimer = null;
    this.check(gen);
    this.publish({ transition: null, timed: false });
  }

  private async cutscene(file: string) {
    if (this.replaying) return;
    const gen = this.gen;
    await this.ensureLoaded();
    this.check(gen);
    this.publish({ cutscene: file, timed: true });
    await new Promise<void>((res) => {
      const t = setTimeout(res, this.fast ? 50 : 3200);
      this.skipTimer = () => {
        clearTimeout(t);
        res();
      };
    });
    this.skipTimer = null;
    this.check(gen);
    this.publish({ cutscene: null, timed: false });
  }

  private async ensureLoaded() {
    const srcs = new Set<string>();
    const add = (l: LayerState | null) => {
      if (!l) return;
      if (l.src) srcs.add(l.src);
      l.frames?.forEach((f) => srcs.add(f.src));
    };
    add(this.stage.bg);
    this.stage.layers.forEach(add);
    await Promise.all([...srcs].map(preload));
  }

  // ---- телефон ----------------------------------------------------------------------------
  async phoneDial(raw: string[], locked: boolean, start: number): Promise<number> {
    const items: PhoneContact[] = raw.map((r) => {
      const [id, name, sub] = r.split("|");
      return { id, name: name ?? id, sub: sub ?? "" };
    });
    const index = Math.max(0, Math.min(items.length - 1, start || 0));
    this.phone = {
      mode: locked ? "card" : "list",
      items,
      index,
      title: items[index]?.name ?? "",
      sub: items[index]?.sub ?? "",
      status: "",
      pending: true,
    };
    return this.interact("phone", {});
  }

  async phoneCall(title: string, sub: string, status: string) {
    this.phone = {
      mode: "call",
      items: [],
      index: 0,
      title,
      sub,
      status: status === "ring" ? "ring" : status === "end" ? "end" : "talk",
      pending: false,
    };
    if (this.replaying) return;
    this.publish();
    // гудки и «трубку положили» занимают время, разговор — нет
    if (status === "ring") await this.wait(2.6);
    else if (status === "end") await this.wait(1.1);
  }

  async phoneHide() {
    if (!this.phone) return;
    this.phone = null;
    if (this.replaying) return;
    this.publish();
  }

  phoneAct = (i: number) => {
    if (!this.view.phone?.pending) return;
    if (this.phone) this.phone = { ...this.phone, pending: false };
    this.view = { ...this.view, phone: this.phone };
    this.respond(i);
  };

  // ---- реплики --------------------------------------------------------------------------
  private charOf(who: string | null): ResolvedChar {
    if (!who) return { name: null, italic: false };
    // «alias_<тег>» — подмена отображаемого персонажа после знакомства (Студентка → Света)
    const alias = this.store["alias_" + who];
    if (typeof alias === "string" && this.prog.characters.has(alias)) who = alias;
    const c = this.prog.characters.get(who);
    if (!c) return { name: who, italic: false };
    return { name: c.name, color: c.color, italic: !!c.italic };
  }

  async say(who: string | null, rawText: string, id: string) {
    const text = this.interp(rawText);
    const ch = this.charOf(who);
    this.history.push({ name: ch.name, color: ch.color, text });
    const sid = id === "py" ? "py:" + rawText.slice(0, 60) : id;
    await this.interact("say", { say: { name: ch.name, color: ch.color, italic: ch.italic, text, id: sid } });
  }

  // ---- сцена -----------------------------------------------------------------------------
  private makeImage(wordsIn: string[], tag: string, inherit?: LayerState): LayerState | null {
    let words = wordsIn;
    if (words[0] === "expression") {
      try {
        words = [String(this.evalJs(exprToJs(words.slice(1).join(" "))))];
      } catch (e) {
        console.warn("[expression]", words.join(" "), e);
        return null;
      }
    }
    const name = words.join(" ");
    let def = this.prog.images.get(name) ?? this.prog.images.get(words.join("_"));
    const base: LayerState = {
      tag,
      kind: "image",
      name,
      anim: inherit?.anim ?? null,
      fx: inherit?.fx ?? [],
      seq: ++this.seqCounter,
    };
    if (!def) {
      const r = resolveFile(name);
      if (!r) {
        console.warn("[scene] неизвестное изображение:", name);
        return null;
      }
      base.src = r.src;
      return base;
    }
    if (def.kind === "color") return { ...base, kind: "color", color: def.color };
    if (def.kind === "file") {
      const r = resolveFile(def.file);
      if (!r) return null;
      return { ...base, src: r.src, fx: r.fx ? [...base.fx, r.fx] : base.fx };
    }
    const frames = def.frames
      .map((f) => ({ r: resolveFile(f.file), pause: f.pause }))
      .filter((f) => f.r)
      .map((f) => ({ src: f.r!.src, pause: f.pause }));
    if (!frames.length) return null;
    def = def as Extract<typeof def, { kind: "anim" }>;
    // «стрим»: 4 слегка перерисованные картинки подряд давали дрожание всей сцены.
    // Берём один кадр, а мерцание монитора рисуется светом (CSS), а не сменой картинок.
    if (name === "stream_loop" && frames.length > 1) {
      return { ...base, src: frames[Math.min(1, frames.length - 1)].src, light: "monitor" };
    }
    return { ...base, src: frames[0].src, frames, loop: def.loop };
  }

  private transformsFor(layer: LayerState, st: SceneStmt): LayerState {
    if (!st.at.length && !st.atl) return layer;
    let anim: ResolvedAtl | null = null;
    const fx: string[] = [];
    const take = (spec: import("./atl").AtlSpec) => {
      const r = resolveAtl(spec, this.rng);
      if (r.steps.length && !anim) anim = r;
      fx.push(...r.fx);
    };
    for (const a of st.at) {
      const spec = this.prog.transforms.get(a.trim());
      if (spec) take(spec);
    }
    if (st.atl) take(st.atl);
    return { ...layer, anim, fx: [...layer.fx.filter((f) => f === "sunset"), ...fx] };
  }

  private doScene(st: SceneStmt) {
    const layer = this.makeImage(st.words, "bg");
    if (!layer) {
      this.stage = { bg: null, layers: [] };
      return;
    }
    layer.anim = null;
    layer.fx = layer.fx.filter((f) => f === "sunset");
    this.stage = { bg: this.transformsFor(layer, st), layers: [] };
  }

  private doShow(st: SceneStmt) {
    if (st.words[0] === "text") {
      const at = st.at.map((a) => {
        const m = a.match(/^Position\((.*)\)$/);
        if (m) {
          const o: Record<string, number> = {};
          m[1].split(",").forEach((kv) => {
            const [k, v] = kv.split("=");
            if (k && v) o[k.trim()] = parseFloat(v);
          });
          return { __pos: o };
        }
        const t = this.prog.transforms.has(a) ? { __transform: a } : null;
        return t;
      });
      this.addTextLayer("text", this.interp(st.textArg ?? ""), at.filter(Boolean) as unknown[]);
      return;
    }
    const tag = st.words[0] === "expression" ? "expr_" + st.words.slice(1).join("") : st.words[0];
    const existing = this.stage.layers.find((l) => l.tag === tag);
    let layer = this.makeImage(st.words, tag, existing);
    if (!layer) return;
    layer = this.transformsFor(layer, st);
    const g = groupOf(tag);
    const layers = this.stage.layers.filter((l) => l.tag !== tag && (g === tag || groupOf(l.tag) !== g));
    const at = this.stage.layers.findIndex((l) => l.tag === tag);
    if (at >= 0 && layers.length === this.stage.layers.length - 1) layers.splice(at, 0, layer);
    else layers.push(layer);
    this.stage = { ...this.stage, layers };
  }

  private addTextLayer(tag: string, text: string, atList: unknown[]) {
    let pos: { x: number; y: number } | undefined;
    const fx: string[] = [];
    let anim: ResolvedAtl | null = null;
    for (const a of atList as { __pos?: Record<string, number>; __transform?: string }[]) {
      if (a?.__pos) {
        const p = a.__pos;
        pos = { x: p.xalign ?? p.xpos ?? 0.5, y: p.yalign ?? p.ypos ?? 0.5 };
      } else if (a?.__transform) {
        const spec = this.prog.transforms.get(a.__transform);
        if (spec) {
          const r = resolveAtl(spec, this.rng);
          fx.push(...r.fx);
          if (r.steps.length) anim = r;
        }
      }
    }
    const layer: LayerState = { tag, kind: "text", name: tag, text, pos, anim, fx, seq: ++this.seqCounter };
    const layers = this.stage.layers.filter((l) => l.tag !== tag);
    layers.push(layer);
    this.stage = { ...this.stage, layers };
  }

  private hideTag(tag: string) {
    const g = groupOf(tag);
    this.stage = {
      ...this.stage,
      layers: this.stage.layers.filter((l) => l.tag !== tag && !(g === tag && CHAR_GROUPS.includes(g) && groupOf(l.tag) === g)),
    };
  }

  // ---- экраны ------------------------------------------------------------------------------
  private resolveScreen(nodes: ScreenNode[], actions: ScreenNode["action"][]): ResolvedNode[] {
    const out: ResolvedNode[] = [];
    for (const n of nodes) {
      if (n.type === "if") {
        const ok = this.evalCond(n.cond!);
        out.push(...this.resolveScreen(ok ? n.children : n.elseChildren ?? [], actions));
      } else if (n.type === "image") {
        const r = n.idle ? resolveFile(n.idle) : null;
        if (!r) continue;
        actions.push(n.action ?? null);
        out.push({ type: "image", idx: actions.length - 1, src: r.src, props: n.props });
      } else if (n.type === "text") {
        actions.push(n.action ?? null);
        out.push({ type: "text", idx: actions.length - 1, label: n.label, props: n.props });
      } else if (n.type === "box") {
        out.push({ type: "box", props: n.props, children: this.resolveScreen(n.children, actions) });
      }
    }
    return out;
  }

  // ---- исполнение ----------------------------------------------------------------------------
  private async runFrom(name: string, args: unknown[] | undefined, gen: number): Promise<void> {
    let cur = name;
    let curArgs = args;
    for (;;) {
      this.check(gen);
      const label = this.prog.labels.get(cur);
      if (!label) {
        console.warn("[engine] нет метки:", cur);
        return;
      }
      try {
        this.bindArgs(label, curArgs);
        await this.execBlock(label.body, gen);
        const next = this.prog.labelOrder[label.order + 1];
        if (!next) return;
        cur = next;
        curArgs = undefined;
      } catch (e) {
        if (e instanceof JumpSig) {
          cur = e.target;
          curArgs = undefined;
          continue;
        }
        if (e instanceof ReturnSig) return;
        throw e;
      }
    }
  }

  private bindArgs(label: LabelDef, args?: unknown[]) {
    if (!label.params.length) return;
    const kw: Record<string, unknown> = args && args[args.length - 1] instanceof KW ? (args.pop() as KW).o : {};
    const $ = this.scope();
    label.params.forEach((p, i) => {
      let v: unknown;
      if (args && i < args.length) v = args[i];
      else if (p.name in kw) v = kw[p.name];
      else if (p.def) v = this.fn(p.def)($, $py);
      this.store[p.name] = v;
    });
  }

  private async execBlock(stmts: Stmt[], gen: number): Promise<void> {
    for (const s of stmts) {
      this.check(gen);
      await this.exec(s, gen);
    }
  }

  private async exec(s: Stmt, gen: number): Promise<void> {
    switch (s.k) {
      case "say":
        await this.say(s.who, s.text, s.id);
        break;
      case "scene":
        this.doScene(s);
        await this.transition(parseTransition(s.trans));
        break;
      case "show":
        this.doShow(s);
        await this.transition(parseTransition(s.trans));
        break;
      case "hide":
        this.hideTag(s.words[0]);
        await this.transition(parseTransition(s.trans));
        break;
      case "with":
        await this.transition(parseTransition(s.trans));
        break;
      case "pause":
        if (s.secs === undefined) await this.interact("pause", { clickToContinue: true });
        else await this.wait(Number(this.evalJs(s.secs)));
        break;
      case "window":
      case "audio":
        break;
      case "jump":
        throw new JumpSig(s.target);
      case "return":
        throw new ReturnSig();
      case "call": {
        const args = s.args ? (this.evalJs(s.args) as unknown[]) : undefined;
        await this.runFrom(s.target, args, gen);
        break;
      }
      case "callscreen": {
        const nodes = this.prog.screens.get(s.name);
        if (!nodes) {
          console.warn("[engine] нет экрана:", s.name);
          await this.interact("pause", { clickToContinue: true });
          break;
        }
        const actions: ScreenNode["action"][] = [];
        const resolved = this.resolveScreen(nodes, actions);
        const idx = await this.interact("screen", { screen: { name: s.name, nodes: resolved } });
        const act = actions[idx];
        if (act?.kind === "jump") throw new JumpSig(act.target);
        if (act?.kind === "mainmenu") {
          // как MainMenu() в Ren'Py: выход в главное меню, а не «возврат по стеку вызовов»
          this.onMainMenu?.();
          this.stop();
          throw new Abort();
        }
        break;
      }
      case "menu": {
        const visible = s.items.map((it, i) => ({ it, i })).filter(({ it }) => !it.cond || this.evalCond(it.cond));
        const choice = await this.interact("menu", {
          menu: {
            caption: s.caption ? this.interp(s.caption) : undefined,
            items: visible.map(({ it }, index) => ({ text: this.interp(it.text), index })),
          },
        });
        const picked = visible[choice];
        if (picked) await this.execBlock(picked.it.body, gen);
        break;
      }
      case "if": {
        for (const b of s.branches) {
          if (b.cond === null || this.evalCond(b.cond)) {
            await this.execBlock(b.body, gen);
            break;
          }
        }
        break;
      }
      case "py": {
        try {
          await this.afn(s.js)(this.scope(), $py);
        } catch (e) {
          if (e instanceof Abort || e instanceof JumpSig || e instanceof ReturnSig) throw e;
          console.warn("[python]", s.id, e);
        }
        break;
      }
    }
  }
}
