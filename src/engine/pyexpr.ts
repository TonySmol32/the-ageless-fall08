/**
 * Мини-транспайлер Python -> JavaScript для той части Python, которую
 * используют .rpy-скрипты (выражения, присваивания, for/if/while).
 *
 * Все идентификаторы читаются/пишутся через объект `$` (хранилище переменных
 * игры, аналог `store` в Ren'Py), поэтому `$ x += 1` -> `$.x = $.x + 1`.
 */

type Tok = { t: "num" | "str" | "name" | "op"; v: string };

const OPS3 = ["//=", "**=", "..."];
const OPS2 = ["==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "//", "**", "->"];

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      i++;
      continue;
    }
    if (c === "#") break;
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] || ""))) {
      let j = i;
      while (j < src.length && /[0-9._]/.test(src[j])) j++;
      out.push({ t: "num", v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[A-Za-z_\u0400-\u04FF]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z_0-9\u0400-\u04FF]/.test(src[j])) j++;
      const word = src.slice(i, j);
      // префиксы строк: r"", f"" и т.п.
      if (/^(r|f|u|b|rb|br)$/i.test(word) && (src[j] === '"' || src[j] === "'")) {
        i = j;
        continue;
      }
      out.push({ t: "name", v: word });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      const triple = src.substr(i, 3) === c.repeat(3);
      const q = triple ? c.repeat(3) : c;
      let j = i + q.length;
      let s = "";
      while (j < src.length && src.substr(j, q.length) !== q) {
        if (src[j] === "\\" && j + 1 < src.length) {
          const n = src[j + 1];
          s += n === "n" ? "\n" : n === "t" ? "\t" : n;
          j += 2;
        } else {
          s += src[j++];
        }
      }
      out.push({ t: "str", v: s });
      i = j + q.length;
      continue;
    }
    const three = src.substr(i, 3);
    if (OPS3.includes(three)) {
      out.push({ t: "op", v: three });
      i += 3;
      continue;
    }
    const two = src.substr(i, 2);
    if (OPS2.includes(two)) {
      out.push({ t: "op", v: two });
      i += 2;
      continue;
    }
    out.push({ t: "op", v: c });
    i++;
  }
  return out;
}

const ATTR_RENAME: Record<string, string> = { append: "push", lower: "toLowerCase", upper: "toUpperCase" };

class ExprParser {
  p = 0;
  constructor(public toks: Tok[]) {}
  peek(o = 0) {
    return this.toks[this.p + o];
  }
  next() {
    return this.toks[this.p++];
  }
  isOp(v: string, o = 0) {
    const t = this.peek(o);
    return !!t && t.t === "op" && t.v === v;
  }
  isName(v: string, o = 0) {
    const t = this.peek(o);
    return !!t && t.t === "name" && t.v === v;
  }
  expectOp(v: string) {
    if (!this.isOp(v)) throw new Error(`Ожидалось "${v}", найдено "${this.peek()?.v ?? "конец"}"`);
    this.p++;
  }
  done() {
    return this.p >= this.toks.length;
  }

  /** выражение, допускающее запятую верхнего уровня (кортеж) */
  exprList(): string {
    const first = this.ternary();
    if (!this.isOp(",")) return first;
    const items = [first];
    while (this.isOp(",")) {
      this.next();
      if (this.done()) break;
      items.push(this.ternary());
    }
    return `[${items.join(",")}]`;
  }

  ternary(): string {
    const a = this.orExpr();
    if (this.isName("if")) {
      this.next();
      const c = this.orExpr();
      if (!this.isName("else")) throw new Error("Ожидалось else в тернарном выражении");
      this.next();
      const b = this.ternary();
      return `(($py.truthy(${c})) ? ${a} : ${b})`;
    }
    return a;
  }
  orExpr(): string {
    let l = this.andExpr();
    while (this.isName("or")) {
      this.next();
      const r = this.andExpr();
      l = `$py.or(${l}, () => ${r})`;
    }
    return l;
  }
  andExpr(): string {
    let l = this.notExpr();
    while (this.isName("and")) {
      this.next();
      const r = this.notExpr();
      l = `$py.and(${l}, () => ${r})`;
    }
    return l;
  }
  notExpr(): string {
    if (this.isName("not")) {
      this.next();
      return `(!$py.truthy(${this.notExpr()}))`;
    }
    return this.comparison();
  }
  comparison(): string {
    let l = this.arith();
    for (;;) {
      const t = this.peek();
      if (!t) break;
      if (t.t === "op" && ["==", "!=", "<", ">", "<=", ">="].includes(t.v)) {
        this.next();
        const r = this.arith();
        l = `(${l} ${t.v === "==" ? "===" : t.v === "!=" ? "!==" : t.v} ${r})`;
        l = l.replace(/ === /, " === ");
      } else if (t.t === "name" && t.v === "in") {
        this.next();
        l = `$py.in(${l}, ${this.arith()})`;
      } else if (t.t === "name" && t.v === "not" && this.isName("in", 1)) {
        this.next();
        this.next();
        l = `(!$py.in(${l}, ${this.arith()}))`;
      } else if (t.t === "name" && t.v === "is") {
        this.next();
        let neg = false;
        if (this.isName("not")) {
          this.next();
          neg = true;
        }
        const r = this.arith();
        l = `(${l} ${neg ? "!==" : "==="} ${r})`;
      } else break;
    }
    return l;
  }
  arith(): string {
    let l = this.term();
    while (this.isOp("+") || this.isOp("-")) {
      const op = this.next().v;
      l = `(${l} ${op} ${this.term()})`;
    }
    return l;
  }
  term(): string {
    let l = this.unary();
    while (this.isOp("*") || this.isOp("/") || this.isOp("%") || this.isOp("//")) {
      const op = this.next().v;
      const r = this.unary();
      l = op === "//" ? `Math.floor(${l} / ${r})` : `(${l} ${op} ${r})`;
    }
    return l;
  }
  unary(): string {
    if (this.isOp("-")) {
      this.next();
      return `(-${this.unary()})`;
    }
    if (this.isOp("+")) {
      this.next();
      return this.unary();
    }
    return this.power();
  }
  power(): string {
    const b = this.postfix();
    if (this.isOp("**")) {
      this.next();
      return `(${b} ** ${this.unary()})`;
    }
    return b;
  }
  args(close: string): string {
    const parts: string[] = [];
    const kw: string[] = [];
    while (!this.isOp(close)) {
      if (this.peek()?.t === "name" && this.isOp("=", 1)) {
        const k = this.next().v;
        this.next();
        kw.push(`${JSON.stringify(k)}: ${this.ternary()}`);
      } else {
        parts.push(this.ternary());
      }
      if (this.isOp(",")) this.next();
      else break;
    }
    this.expectOp(close);
    if (kw.length) parts.push(`$py.kw({${kw.join(",")}})`);
    return parts.join(", ");
  }
  postfix(): string {
    let e = this.atom();
    for (;;) {
      if (this.isOp(".")) {
        this.next();
        const n = this.next().v;
        e = `${e}.${ATTR_RENAME[n] ?? n}`;
      } else if (this.isOp("(")) {
        this.next();
        const a = this.args(")");
        const isRenpy = /^\$\.renpy\./.test(e);
        e = isRenpy ? `(await ${e}(${a}))` : `${e}(${a})`;
      } else if (this.isOp("[")) {
        this.next();
        const idx = this.ternary();
        this.expectOp("]");
        e = `$py.idx(${e}, ${idx})`;
      } else break;
    }
    return e;
  }
  atom(): string {
    const t = this.next();
    if (!t) throw new Error("Неожиданный конец выражения");
    if (t.t === "num") return t.v.replace(/_/g, "");
    if (t.t === "str") {
      // склеивание соседних строковых литералов
      let s = t.v;
      while (this.peek()?.t === "str") s += this.next().v;
      return JSON.stringify(s);
    }
    if (t.t === "name") {
      if (t.v === "True") return "true";
      if (t.v === "False") return "false";
      if (t.v === "None") return "null";
      return `$.${t.v}`;
    }
    if (t.v === "(") {
      if (this.isOp(")")) {
        this.next();
        return "[]";
      }
      const first = this.ternary();
      if (this.isOp(",")) {
        const items = [first];
        while (this.isOp(",")) {
          this.next();
          if (this.isOp(")")) break;
          items.push(this.ternary());
        }
        this.expectOp(")");
        return `[${items.join(",")}]`;
      }
      this.expectOp(")");
      return `(${first})`;
    }
    if (t.v === "[") {
      const items: string[] = [];
      while (!this.isOp("]")) {
        items.push(this.ternary());
        if (this.isOp(",")) this.next();
        else break;
      }
      this.expectOp("]");
      return `[${items.join(",")}]`;
    }
    if (t.v === "{") {
      const items: string[] = [];
      while (!this.isOp("}")) {
        const k = this.ternary();
        this.expectOp(":");
        const v = this.ternary();
        items.push(`[${k}, ${v}]`);
        if (this.isOp(",")) this.next();
        else break;
      }
      this.expectOp("}");
      return `Object.fromEntries([${items.join(",")}])`;
    }
    throw new Error(`Неожиданный токен "${t.v}"`);
  }
}

export function exprToJs(src: string): string {
  const p = new ExprParser(tokenize(src));
  const js = p.exprList();
  if (!p.done()) throw new Error(`Лишние символы в выражении: ${src}`);
  return js;
}

/** Разбор цели присваивания (name | tuple) -> JS-код присваивания */
function assignTo(target: ExprParser, valueJs: string, depth = 0): string {
  if (target.isOp("(") || target.isOp("[")) {
    const close = target.next().v === "(" ? ")" : "]";
    const tmp = `__t${depth}`;
    let code = `{ const ${tmp} = ${valueJs}; `;
    let i = 0;
    while (!target.isOp(close)) {
      code += assignTo(target, `${tmp}[${i}]`, depth + 1);
      i++;
      if (target.isOp(",")) target.next();
      else break;
    }
    target.expectOp(close);
    return code + "} ";
  }
  // name (с возможными .attr / [idx])
  let lhs = `$.${target.next().v}`;
  for (;;) {
    if (target.isOp(".")) {
      target.next();
      lhs += `.${target.next().v}`;
    } else if (target.isOp("[")) {
      target.next();
      lhs += `[${target.ternary()}]`;
      target.expectOp("]");
    } else break;
  }
  return `${lhs} = ${valueJs}; `;
}

function targetListToJs(toks: Tok[], valueJs: string): string {
  // "i, (a, b)" -> оборачиваем в кортеж, одиночная цель присваивается напрямую
  let depth = 0;
  let hasComma = false;
  for (const t of toks) {
    if (t.t !== "op") continue;
    if ("([{".includes(t.v)) depth++;
    else if (")]}".includes(t.v)) depth--;
    else if (t.v === "," && depth === 0) hasComma = true;
  }
  const src: Tok[] = hasComma ? [{ t: "op", v: "(" }, ...toks, { t: "op", v: ")" }] : toks;
  return assignTo(new ExprParser(src), valueJs);
}

/** Один простой оператор Python -> JS */
export function simpleStmtToJs(src: string): string {
  const toks = tokenize(src);
  if (!toks.length) return "";
  const first = toks[0];
  if (first.t === "name") {
    if (first.v === "pass") return "";
    if (first.v === "break") return "break; ";
    if (first.v === "continue") return "continue; ";
    if (first.v === "import" || first.v === "from" || first.v === "global") return "";
    if (first.v === "return") return "return; ";
  }
  // поиск присваивания верхнего уровня
  let depth = 0;
  let eq = -1;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.t !== "op") continue;
    if ("([{".includes(t.v)) depth++;
    else if (")]}".includes(t.v)) depth--;
    else if (depth === 0 && (t.v === "=" || /^(\+|-|\*|\/|%|\/\/|\*\*)=$/.test(t.v))) {
      eq = i;
      break;
    }
  }
  if (eq >= 0) {
    const op = toks[eq].v;
    const lhsToks = toks.slice(0, eq);
    const rhs = new ExprParser(toks.slice(eq + 1));
    let rhsJs = rhs.exprList();
    if (op === "=") {
      // цепочка a = b = c не поддерживается — не используется в проектах
      return targetListToJs(lhsToks, rhsJs);
    }
    const lhsParser = new ExprParser(lhsToks);
    const lhsJs = lhsParser.postfix();
    const bop = op.slice(0, -1);
    if (bop === "//") rhsJs = `Math.floor(${lhsJs} / ${rhsJs})`;
    else rhsJs = `(${lhsJs} ${bop} ${rhsJs})`;
    return `${lhsJs} = ${rhsJs}; `;
  }
  const p = new ExprParser(toks);
  const js = p.exprList();
  if (!p.done()) throw new Error(`Не удалось разобрать: ${src}`);
  return `${js}; `;
}

export interface PyLine {
  indent: number;
  text: string;
}

/** Блок python (с отступами) -> JS-код */
export function blockToJs(lines: PyLine[]): string {
  let out = "";
  const stack: number[] = [];
  const closeTo = (indent: number) => {
    while (stack.length && stack[stack.length - 1] >= indent) {
      stack.pop();
      out += "} ";
    }
  };
  for (let li = 0; li < lines.length; li++) {
    const { indent, text } = lines[li];
    const s = text.trim();
    if (!s) continue;
    // else/elif должны присоединяться к предыдущему if без лишней закрывающей скобки
    const isElse = /^(elif\b|else\b)/.test(s);
    if (isElse) {
      while (stack.length && stack[stack.length - 1] > indent) {
        stack.pop();
        out += "} ";
      }
      if (stack.length && stack[stack.length - 1] === indent) {
        stack.pop();
        // закрываем предыдущий блок, открываем следующий
      }
    } else {
      closeTo(indent);
    }
    let m: RegExpMatchArray | null;
    if ((m = s.match(/^for\s+(.+?)\s+in\s+(.+):$/))) {
      const iterJs = new ExprParser(tokenize(m[2])).exprList();
      out += `for (const __it${indent} of $py.iter(${iterJs})) { ${targetListToJs(tokenize(m[1]), `__it${indent}`)}`;
      stack.push(indent);
    } else if ((m = s.match(/^while\s+(.+):$/))) {
      out += `while ($py.truthy(${exprToJs(m[1])})) { `;
      stack.push(indent);
    } else if ((m = s.match(/^if\s+(.+):$/))) {
      out += `if ($py.truthy(${exprToJs(m[1])})) { `;
      stack.push(indent);
    } else if ((m = s.match(/^elif\s+(.+):$/))) {
      out += `} else if ($py.truthy(${exprToJs(m[1])})) { `;
      stack.push(indent);
    } else if (/^else\s*:$/.test(s)) {
      out += `} else { `;
      stack.push(indent);
    } else {
      out += simpleStmtToJs(s);
    }
  }
  closeTo(-1);
  return out;
}

/** Аргументы вызова `a, b, k=v` -> JS-список (последний элемент может быть $py.kw) */
export function argsToJs(src: string): string {
  const p = new ExprParser(tokenize(src + ")"));
  return `[${p.args(")")}]`;
}

/** Разбить строку по запятым верхнего уровня (вне скобок и кавычек) */
export function splitTopLevel(src: string, sep = ","): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  let q: string | null = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      cur += c;
      if (c === "\\") cur += src[++i] ?? "";
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      cur += c;
    } else if ("([{".includes(c)) {
      depth++;
      cur += c;
    } else if (")]}".includes(c)) {
      depth--;
      cur += c;
    } else if (c === sep && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
