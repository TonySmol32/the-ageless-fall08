/**
 * Парсер подмножества Ren'Py (.rpy) -> AST, который исполняет runtime.ts.
 * Поддержано всё, что используется в проекте: label (с параметрами), jump, call,
 * call screen, return, scene/show/hide/with, pause, menu (с условиями), if/elif/else,
 * $ и python-блоки, define/default, image (в т.ч. анимации), transform, screen.
 */
import { argsToJs, blockToJs, exprToJs, simpleStmtToJs, splitTopLevel, type PyLine } from "./pyexpr";
import { parseAtl, type AtlSpec } from "./atl";

export interface RawNode {
  text: string;
  line: number;
  indent: number;
  children: RawNode[];
}

export type Stmt =
  | { k: "say"; who: string | null; text: string; id: string }
  | { k: "scene" | "show"; words: string[]; textArg?: string; at: string[]; atl?: AtlSpec; trans?: string; id: string }
  | { k: "hide"; words: string[]; trans?: string }
  | { k: "with"; trans: string }
  | { k: "pause"; secs?: string }
  | { k: "window" }
  | { k: "jump"; target: string }
  | { k: "call"; target: string; args?: string }
  | { k: "callscreen"; name: string }
  | { k: "return" }
  | { k: "menu"; caption?: string; items: { text: string; cond?: string; body: Stmt[] }[]; id: string }
  | { k: "if"; branches: { cond: string | null; body: Stmt[] }[] }
  | { k: "py"; js: string; id: string }
  | { k: "audio"; op: string; what: string };

export interface LabelDef {
  name: string;
  params: { name: string; def?: string }[];
  body: Stmt[];
  order: number;
}

export interface CharacterDef {
  name: string | null;
  color?: string;
  italic?: boolean;
}

export type ImageDef =
  | { kind: "file"; file: string }
  | { kind: "color"; color: string }
  | { kind: "anim"; frames: { file: string; pause: number }[]; loop: boolean };

export interface ScreenNode {
  type: "image" | "text" | "if" | "box" | "add";
  /** imagebutton */
  idle?: string;
  action?: { kind: "jump"; target: string } | { kind: "return" } | { kind: "mainmenu" } | null;
  /** textbutton */
  label?: string;
  props: Record<string, string>;
  cond?: string;
  children: ScreenNode[];
  elseChildren?: ScreenNode[];
}

export interface Program {
  labels: Map<string, LabelDef>;
  labelOrder: string[];
  characters: Map<string, CharacterDef>;
  defines: { name: string; js: string }[];
  defaults: { name: string; js: string }[];
  images: Map<string, ImageDef>;
  transforms: Map<string, AtlSpec>;
  screens: Map<string, ScreenNode[]>;
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Предобработка: логические строки + дерево по отступам
// ---------------------------------------------------------------------------

function bracketDelta(s: string): number {
  let d = 0;
  let q: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") q = c;
    else if (c === "#") break;
    else if ("([{".includes(c)) d++;
    else if (")]}".includes(c)) d--;
  }
  return d;
}

function stripComment(s: string): string {
  let q: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") q = c;
    else if (c === "#") return s.slice(0, i);
  }
  return s;
}

function buildTree(src: string): RawNode[] {
  const rawLines = src.replace(/^\uFEFF/, "").split(/\r?\n/);
  const logical: { indent: number; text: string; line: number }[] = [];
  let skipIndent = -1;
  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    if (!raw.trim()) continue;
    const indent = raw.match(/^[ \t]*/)![0].replace(/\t/g, "    ").length;
    const trimmed = raw.trim();
    if (skipIndent >= 0) {
      if (indent > skipIndent) continue;
      skipIndent = -1;
    }
    if (trimmed.startsWith("#")) continue;
    if (/^init\b.*:\s*(#.*)?$/.test(trimmed)) {
      skipIndent = indent;
      continue;
    }
    let text = stripComment(trimmed).trim();
    let depth = bracketDelta(text);
    const startLine = i + 1;
    while (depth > 0 && i + 1 < rawLines.length) {
      i++;
      const more = stripComment(rawLines[i].trim()).trim();
      text += " " + more;
      depth += bracketDelta(more);
    }
    logical.push({ indent, text, line: startLine });
  }
  const root: RawNode = { text: "", line: 0, indent: -1, children: [] };
  const stack: RawNode[] = [root];
  for (const l of logical) {
    const node: RawNode = { text: l.text, line: l.line, indent: l.indent, children: [] };
    while (stack.length > 1 && stack[stack.length - 1].indent >= l.indent) stack.pop();
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  }
  return root.children;
}

function flattenPy(nodes: RawNode[]): PyLine[] {
  const out: PyLine[] = [];
  const walk = (ns: RawNode[]) => {
    for (const n of ns) {
      out.push({ indent: n.indent, text: n.text });
      walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

// ---------------------------------------------------------------------------
// Вспомогательные
// ---------------------------------------------------------------------------

function unquote(s: string): string {
  const q = s[0];
  const body = s.slice(1, -1);
  return body.replace(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c === "t" ? "\t" : c)).replace(new RegExp(`\\\\${q}`, "g"), q);
}

/** Читает строку в кавычках в начале s; возвращает [строка, остаток] */
function readString(s: string): [string, string] | null {
  const q = s[0];
  if (q !== '"' && q !== "'") return null;
  let i = 1;
  while (i < s.length && s[i] !== q) {
    if (s[i] === "\\") i++;
    i++;
  }
  if (i >= s.length) return null;
  return [unquote(s.slice(0, i + 1)), s.slice(i + 1).trim()];
}

/** разбивает "scene X Y at A, B with T" на части, не трогая содержимое скобок/кавычек */
function splitClauses(s: string): { head: string; at?: string; with?: string; as?: string } {
  const res: { head: string; at?: string; with?: string; as?: string } = { head: "" };
  let depth = 0;
  let q: string | null = null;
  let cur = "head";
  let buf = "";
  const parts: Record<string, string> = {};
  const flush = () => {
    parts[cur] = (parts[cur] ?? "") + buf;
    buf = "";
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (q) {
      buf += c;
      if (c === "\\") buf += s[++i] ?? "";
      else if (c === q) q = null;
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      buf += c;
      i++;
      continue;
    }
    if ("([{".includes(c)) depth++;
    if (")]}".includes(c)) depth--;
    if (depth === 0 && /\s/.test(c)) {
      const m = s.slice(i).match(/^\s+(at|with|as|behind|onlayer|zorder)\s+/);
      if (m) {
        flush();
        cur = m[1];
        i += m[0].length;
        continue;
      }
    }
    buf += c;
    i++;
  }
  flush();
  res.head = (parts.head ?? "").trim();
  res.at = parts.at?.trim();
  res.with = parts.with?.trim();
  res.as = parts.as?.trim();
  return res;
}

const KEYWORDS = new Set([
  "label", "jump", "call", "return", "scene", "show", "hide", "with", "pause", "window", "menu", "if", "elif", "else",
  "python", "define", "default", "image", "transform", "screen", "style", "play", "stop", "queue", "init", "nvl",
  "voice", "translate", "pass", "while", "for", "camera",
]);

let uid = 0;

class Parser {
  prog: Program = {
    labels: new Map(),
    labelOrder: [],
    characters: new Map(),
    defines: [],
    defaults: [],
    images: new Map(),
    transforms: new Map(),
    screens: new Map(),
    warnings: [],
  };
  file = "";

  warn(n: RawNode, msg: string) {
    this.prog.warnings.push(`${this.file}:${n.line}: ${msg} → «${n.text.slice(0, 80)}»`);
  }

  parseFile(file: string, src: string) {
    this.file = file;
    const tree = buildTree(src);
    for (let i = 0; i < tree.length; i++) {
      const n = tree[i];
      try {
        this.topLevel(n);
      } catch (e) {
        this.warn(n, `ошибка разбора: ${(e as Error).message}`);
      }
    }
  }

  topLevel(n: RawNode) {
    const t = n.text;
    let m: RegExpMatchArray | null;
    if ((m = t.match(/^label\s+([\w.]+)\s*(?:\((.*)\))?\s*:$/))) {
      const params = m[2]
        ? splitTopLevel(m[2]).map((p) => {
            const [name, ...rest] = splitTopLevel(p, "=");
            return { name: name.trim(), def: rest.length ? exprToJs(rest.join("=")) : undefined };
          })
        : [];
      const def: LabelDef = { name: m[1], params, body: this.block(n.children), order: this.prog.labelOrder.length };
      this.prog.labels.set(def.name, def);
      this.prog.labelOrder.push(def.name);
    } else if ((m = t.match(/^define\s+([\w.]+)\s*=\s*(.*)$/))) {
      const name = m[1];
      const ch = m[2].match(/^Character\((.*)\)$/);
      if (ch) {
        const args = splitTopLevel(ch[1]);
        let nm: string | null = null;
        const first = args[0];
        if (first && first !== "None" && !first.includes("=")) nm = readString(first)?.[0] ?? null;
        const colorArg = args.find((a) => /^color\s*=/.test(a));
        const color = colorArg ? readString(colorArg.replace(/^color\s*=\s*/, ""))?.[0] : undefined;
        this.prog.characters.set(name, { name: nm, color, italic: args.some((a) => /italic\s*=\s*True/.test(a)) });
      } else if (!name.includes(".")) {
        try {
          this.prog.defines.push({ name, js: exprToJs(m[2]) });
        } catch {
          /* Fade(...) и подобное — обрабатывается именем в runtime */
        }
      }
    } else if ((m = t.match(/^default\s+([\w.]+)\s*=\s*(.*)$/))) {
      this.prog.defaults.push({ name: m[1], js: exprToJs(m[2]) });
    } else if ((m = t.match(/^image\s+(.+?)\s*=\s*(.+)$/))) {
      const name = m[1].trim().replace(/\s+/g, " ");
      const val = readString(m[2].trim());
      if (val) {
        const v = val[0];
        this.prog.images.set(name, v.startsWith("#") ? { kind: "color", color: v } : { kind: "file", file: v });
      }
    } else if ((m = t.match(/^image\s+(.+?)\s*:$/))) {
      const name = m[1].trim().replace(/\s+/g, " ");
      const frames: { file: string; pause: number }[] = [];
      let loop = false;
      for (const c of n.children) {
        const s = readString(c.text);
        const p = c.text.match(/^pause\s+([\d.]+)/);
        if (s) frames.push({ file: s[0], pause: 0 });
        else if (p && frames.length) frames[frames.length - 1].pause = parseFloat(p[1]);
        else if (c.text.trim() === "repeat") loop = true;
      }
      this.prog.images.set(name, { kind: "anim", frames, loop });
    } else if ((m = t.match(/^transform\s+(\w+)\s*(?:\(.*\))?\s*:$/))) {
      this.prog.transforms.set(m[1], parseAtl(n.children));
    } else if ((m = t.match(/^screen\s+(\w+)\s*(?:\(.*\))?\s*:$/))) {
      this.prog.screens.set(m[1], this.screenNodes(n.children));
    } else if (/^(style|translate|init|python)\b/.test(t)) {
      /* пропускаем */
    } else {
      this.warn(n, "неизвестная конструкция верхнего уровня");
    }
  }

  // ---- экраны -------------------------------------------------------------
  props(rest: string): Record<string, string> {
    const out: Record<string, string> = {};
    const re = /([A-Za-z_]\w*)\s+(\([^)]*\)|\[[^\]]*\]|"[^"]*"|[A-Za-z_][\w.]*\([^)]*\)|\S+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(rest))) out[m[1]] = m[2];
    return out;
  }

  parseAction(v?: string): ScreenNode["action"] {
    if (!v) return null;
    let m: RegExpMatchArray | null;
    if ((m = v.match(/^Jump\(\s*["'](.+?)["']\s*\)$/))) return { kind: "jump", target: m[1] };
    if (/^Return\(/.test(v)) return { kind: "return" };
    if (/^MainMenu\(/.test(v)) return { kind: "mainmenu" };
    return null;
  }

  fileOf(v?: string): string | undefined {
    if (!v) return undefined;
    const m = v.match(/["']([^"']+)["']/);
    return m?.[1];
  }

  screenNodes(nodes: RawNode[]): ScreenNode[] {
    const out: ScreenNode[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const t = n.text;
      let m: RegExpMatchArray | null;
      if (/^(if)\b/.test(t)) {
        const node: ScreenNode = {
          type: "if",
          cond: exprToJs(t.replace(/^if\s+/, "").replace(/:$/, "")),
          props: {},
          children: this.screenNodes(n.children),
        };
        const nx = nodes[i + 1];
        if (nx && /^else\s*:$/.test(nx.text)) {
          node.elseChildren = this.screenNodes(nx.children);
          i++;
        }
        out.push(node);
      } else if ((m = t.match(/^(imagebutton)\b\s*:?\s*(.*)$/))) {
        const props: Record<string, string> = this.props(m[2].replace(/:$/, ""));
        for (const c of n.children) Object.assign(props, this.props(c.text));
        out.push({
          type: "image",
          idle: this.fileOf(props.idle),
          action: this.parseAction(props.action),
          props,
          children: [],
        });
      } else if ((m = t.match(/^textbutton\s+("(?:[^"\\]|\\.)*")\s*:?\s*(.*)$/))) {
        const props = this.props(m[2].replace(/:$/, ""));
        for (const c of n.children) Object.assign(props, this.props(c.text));
        out.push({ type: "text", label: unquote(m[1]), action: this.parseAction(props.action), props, children: [] });
      } else if (/^(hbox|vbox|fixed|frame)\b/.test(t)) {
        const props = this.props(t.replace(/^\w+/, "").replace(/:$/, ""));
        for (const c of n.children) if (!/^(textbutton|imagebutton|if|hbox|vbox)\b/.test(c.text)) Object.assign(props, this.props(c.text));
        out.push({
          type: "box",
          props: { ...props, dir: t.startsWith("vbox") ? "col" : "row" },
          children: this.screenNodes(n.children.filter((c) => /^(textbutton|imagebutton|if|hbox|vbox|fixed)\b/.test(c.text))),
        });
      } else if (/^add\b/.test(t)) {
        out.push({ type: "add", idle: this.fileOf(t), props: {}, children: [] });
      }
      // zorder и прочее — игнорируем
    }
    return out;
  }

  // ---- операторы ----------------------------------------------------------
  block(nodes: RawNode[]): Stmt[] {
    const out: Stmt[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      try {
        const t = n.text;
        if (/^if\s/.test(t)) {
          const branches: { cond: string | null; body: Stmt[] }[] = [
            { cond: exprToJs(t.replace(/^if\s+/, "").replace(/:$/, "")), body: this.block(n.children) },
          ];
          for (;;) {
            const nx = nodes[i + 1];
            if (!nx) break;
            if (/^elif\s/.test(nx.text)) {
              branches.push({ cond: exprToJs(nx.text.replace(/^elif\s+/, "").replace(/:$/, "")), body: this.block(nx.children) });
              i++;
            } else if (/^else\s*:$/.test(nx.text)) {
              branches.push({ cond: null, body: this.block(nx.children) });
              i++;
              break;
            } else break;
          }
          out.push({ k: "if", branches });
        } else {
          const s = this.stmt(n);
          if (s) out.push(s);
        }
      } catch (e) {
        this.warn(n, `ошибка: ${(e as Error).message}`);
      }
    }
    return out;
  }

  stmt(n: RawNode): Stmt | null {
    const t = n.text;
    const id = `${this.file}:${n.line}`;
    let m: RegExpMatchArray | null;

    if (t.startsWith("$")) return { k: "py", js: simpleStmtToJs(t.replace(/^\$\s*/, "")), id };
    if (/^python\b.*:$/.test(t)) return { k: "py", js: blockToJs(flattenPy(n.children)), id };
    if ((m = t.match(/^jump\s+([\w.]+)$/))) return { k: "jump", target: m[1] };
    if ((m = t.match(/^call\s+screen\s+(\w+)/))) return { k: "callscreen", name: m[1] };
    if ((m = t.match(/^call\s+([\w.]+)\s*(?:\((.*)\))?\s*(?:from\s+\w+)?$/))) {
      return { k: "call", target: m[1], args: m[2] ? argsToJs(m[2]) : undefined };
    }
    if (/^return\b/.test(t)) return { k: "return" };
    if (t === "pass") return null;
    if ((m = t.match(/^pause(?:\s+(.+))?$/))) return { k: "pause", secs: m[1] ? exprToJs(m[1]) : undefined };
    if (/^window\b/.test(t)) return { k: "window" };
    if ((m = t.match(/^with\s+(.+)$/))) return { k: "with", trans: m[1].trim() };
    if ((m = t.match(/^(play|stop|queue)\s+(.*)$/))) return { k: "audio", op: m[1], what: m[2] };
    if (/^menu\b.*:$/.test(t)) return this.menu(n, id);
    if ((m = t.match(/^(scene|show)\s+(.*?):?$/)) && !/^(scene|show)\s*=/.test(t)) {
      const kind = m[1] as "scene" | "show";
      const hasBlock = n.children.length > 0 && t.endsWith(":");
      const body = hasBlock ? t.replace(/:$/, "") : t;
      const c = splitClauses(body.replace(/^(scene|show)\s*/, ""));
      let words: string[];
      let textArg: string | undefined;
      if (/^text\b/.test(c.head)) {
        words = ["text"];
        const rs = readString(c.head.replace(/^text\s*/, ""));
        textArg = rs ? rs[0] : "";
      } else words = c.head.split(/\s+/).filter(Boolean);
      return {
        k: kind,
        words,
        textArg,
        at: c.at ? splitTopLevel(c.at) : [],
        atl: hasBlock ? parseAtl(n.children) : undefined,
        trans: c.with,
        id,
      };
    }
    if ((m = t.match(/^hide\s+(.*)$/))) {
      const c = splitClauses(m[1]);
      return { k: "hide", words: c.head.split(/\s+/).filter(Boolean), trans: c.with };
    }
    // реплика
    {
      const sm = t.match(/^(?:([A-Za-z_]\w*)(?:\s+[A-Za-z_]\w*)*?\s+)?("(?:[^"\\]|\\.)*")(?:\s+with\s+.+)?$/);
      if (sm && !KEYWORDS.has(sm[1] ?? "")) {
        return { k: "say", who: sm[1] ?? null, text: unquote(sm[2]), id };
      }
    }
    this.warn(n, "неподдерживаемый оператор");
    return null;
  }

  menu(n: RawNode, id: string): Stmt {
    const items: { text: string; cond?: string; body: Stmt[] }[] = [];
    let caption: string | undefined;
    for (const c of n.children) {
      const rs = readString(c.text);
      if (!rs) continue;
      let rest = rs[1];
      if (!c.children.length && !rest.endsWith(":")) {
        caption = rs[0];
        continue;
      }
      let cond: string | undefined;
      rest = rest.replace(/:$/, "").trim();
      const cm = rest.match(/^if\s+(.+)$/);
      if (cm) cond = exprToJs(cm[1]);
      items.push({ text: rs[0], cond, body: this.block(c.children) });
    }
    return { k: "menu", caption, items, id: id + "#" + uid++ };
  }
}

export function parseProgram(files: { name: string; src: string }[]): Program {
  const p = new Parser();
  for (const f of files) p.parseFile(f.name, f.src);
  return p.prog;
}
