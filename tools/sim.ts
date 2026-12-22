import fs from "node:fs";
import path from "node:path";
import { parseProgram } from "../src/engine/parser";
import { Engine } from "../src/engine/runtime";

const dir = path.resolve(process.cwd(), "story_src");
const IGNORED = /^(options|gui|screens|crt|old_film2?|00crt_shader)\.rpy$/;
const names = fs.readdirSync(dir).filter((f) => f.endsWith(".rpy") && !IGNORED.test(f)).sort((a, b) => (a === "script.rpy" ? -1 : b === "script.rpy" ? 1 : a.localeCompare(b)));
const prog = parseProgram(names.map((n) => ({ name: n, src: fs.readFileSync(path.join(dir, n), "utf8") })));
if (prog.warnings.length) console.log("PARSE WARNINGS:\n" + prog.warnings.join("\n"));

// статическая проверка меток
const missing = new Set<string>();
const sayIds = new Set<string>();
const walk = (stmts: any[]) => {
  for (const s of stmts ?? []) {
    if ((s.k === "jump" || s.k === "call") && !prog.labels.has(s.target)) missing.add(s.target);
    if (s.k === "say") sayIds.add(s.id);
    if (s.k === "menu") s.items.forEach((i: any) => walk(i.body));
    if (s.k === "if") s.branches.forEach((b: any) => walk(b.body));
  }
};
for (const l of prog.labels.values()) walk(l.body);
console.log("MISSING LABELS:", [...missing]);

const runs = Number(process.argv[2] ?? 300);
const only = process.argv[3]; // фильтр: подстрока, которая должна встретиться в тексте
const seen = new Set<string>();
const endings: Record<string, number> = {};
const origWarn = console.warn;
const warns = new Map<string, number>();
console.warn = (...a: unknown[]) => {
  const k = a.map(String).join(" ").slice(0, 160);
  warns.set(k, (warns.get(k) ?? 0) + 1);
};

function rnd(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FROM_DAY2 = process.env.DAY2 !== undefined;
async function one(seed: number) {
  const eng = new Engine(prog);
  if (FROM_DAY2) {
    const rr = rnd(seed * 31 + 7);
    const pick = <T,>(a: T[]) => a[Math.floor(rr() * a.length)];
    const sc = pick(["nat", "lun", "sveta", "fail"]);
    const rel = (win: boolean) => (win ? 2 : pick([0, -1, -1, 0, -2]));
    const o: Record<string, string> = {
      day1_last_success: sc === "fail" ? "null" : JSON.stringify(sc),
      nat_relation: String(rel(sc === "nat")),
      lun_relation: String(rel(sc === "lun")),
      sveta_relation: String(rel(sc === "sveta")),
      alcohol: String(Math.floor(rr() * 4)),
    };
    if (sc === "fail") o.plan = "false";
    (eng as any).prog = { ...prog, defaults: [...prog.defaults, ...Object.entries(o).map(([name, js]) => ({ name, js }))], labels: new Map(prog.labels).set("start", prog.labels.get("day2_router")!) };
  }
  eng.fast = true;
  const r = rnd(seed * 7919 + 13);
  let steps = 0;
  const log: string[] = [];
  return new Promise<{ ok: boolean; last: string; log: string[]; vars: any }>((resolve) => {
    let done = false;
    const finish = (ok: boolean, last: string) => {
      if (done) return;
      done = true;
      unsub();
      eng.stop();
      resolve({ ok, last, log, vars: eng.vars });
    };
    let timer: any;
    eng.onMainMenu = () => finish(true, "mainmenu");
    const step = () => {
      const v = eng.getView();
      if (v.ended) return finish(false, "ENDED WITHOUT MAIN MENU (script fell through)");
      if (++steps > 6000) return finish(false, "too many steps");
      if (v.say) {
        seen.add(v.say.id);
        log.push((v.say.name ?? "") + ": " + v.say.text.slice(0, 50));
        queueMicrotask(() => eng.advance());
      } else if (v.menu) {
        const i = Math.floor(r() * v.menu.items.length);
        log.push("MENU " + v.menu.items.map((x) => x.text.slice(0, 20)).join(" | ") + " => " + i);
        if (!v.menu.items.length) return finish(false, "EMPTY MENU");
        queueMicrotask(() => eng.choose(i));
      } else if (v.screen) {
        const idxs: number[] = [];
        const col = (ns: any[]) => ns.forEach((n) => { if (n.idx !== undefined) idxs.push(n.idx); if (n.children) col(n.children); });
        col(v.screen.nodes as any);
        const pick = idxs.length ? idxs[Math.floor(r() * idxs.length)] : 0;
        log.push("SCREEN " + v.screen.name + " => " + pick);
        queueMicrotask(() => eng.activate(pick));
      } else if (v.phone && (v.phone as any).pending) {
        const p: any = v.phone;
        const i = Math.floor(r() * Math.max(1, p.items?.length ?? 1));
        log.push("PHONE " + p.mode + " => " + i);
        queueMicrotask(() => eng.phoneAct(i));
      } else if (v.clickToContinue || v.timed) {
        queueMicrotask(() => eng.advance());
      }
      clearTimeout(timer);
      timer = setTimeout(() => finish(false, "STUCK"), 1500);
    };
    const unsub = eng.subscribe(() => queueMicrotask(step));
    eng.start({ seed, inputs: [] } as any);
  });
}

(async () => {
  let bad = 0;
  const finals: Record<string, number> = {};
  for (let s = 1; s <= runs; s++) {
    const res = await one(s);
    const text = res.log.join("\n");
    if (!res.ok) {
      bad++;
      if (bad <= 3) console.log(`RUN ${s} FAIL: ${res.last}\n` + res.log.slice(-8).join("\n"));
    } else {
      const m = [...res.log].reverse().find((l) => l.includes("PHONE"));
      const key = `${res.vars.day3_called ? res.vars.day3_mode : "NOCALL"}:${res.vars.day3_target}:${res.vars.day3_variant}`;
      finals[key] = (finals[key] ?? 0) + 1;
      if (process.env.TRACE && res.vars.alina_relation > 5 && !(globalThis as any).__t) {
        (globalThis as any).__t = 1;
        console.log(res.log.filter((l) => /MENU|Алина/.test(l)).join("\n"));
      }
      if (process.env.DUMP && key.includes(process.env.DUMP) && (finals[key] ?? 0) <= 4) {
        const v = res.vars;
        console.log(key, JSON.stringify({ids: v.day3_ids, best: v.day3_best_score, second: v.day3_second_score, lun: v.lun_relation, nat: v.nat_relation, sv: v.sveta_relation, al: v.alina_relation}));
      }
    }
  }
  console.log("runs", runs, "failed", bad, "finals", finals);
  const unseen = [...sayIds].filter((i) => !seen.has(i));
  console.log("say coverage", seen.size, "/", sayIds.size);
  if (process.env.UNSEEN) console.log(unseen.join("\n"));
  console.log("WARNINGS:", [...warns.entries()].slice(0, 30));
})();
