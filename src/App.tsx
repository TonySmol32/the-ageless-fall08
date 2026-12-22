import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { keyOfSrc } from "./engine/assets";
import { parseProgram } from "./engine/parser";
import { Engine, type HistoryEntry } from "./engine/runtime";
import { Choices, DialogueBox, QuickMenu, type DialogueHandle } from "./ui/Dialogue";
import { FilmOverlay } from "./ui/Effects";
import { PhoneLayer } from "./ui/Phone";
import {
  Cutscene,
  EndCard,
  HistoryPanel,
  PauseMenu,
  SaveLoad,
  SettingsPanel,
  TitleScreen,
} from "./ui/Overlays";
import { ScreenOverlay, StageLayers, TransitionLayer, UCtx, useShake } from "./ui/Stage";
import { parseRich } from "./ui/rich";
import { readSlot, writeSlot, type SaveSlot } from "./ui/saves";
import { isSeen, markSeen, useSettings, getSettings } from "./ui/settings";
import { unlockAudio } from "./ui/audio";

// ---------------------------------------------------------------------------
// Загрузка сценария: все .rpy из story_src (script.rpy первым). Просто добавьте
// новый файл (например day3.rpy) — он подхватится автоматически.
// ---------------------------------------------------------------------------
const rawFiles = import.meta.glob("/story_src/*.rpy", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const IGNORED = /\/(options|gui|screens|crt|old_film2?|00crt_shader)\.rpy$/;
const files = Object.entries(rawFiles)
  .filter(([p]) => !IGNORED.test(p))
  .sort(([a], [b]) => (a.endsWith("/script.rpy") ? -1 : b.endsWith("/script.rpy") ? 1 : a.localeCompare(b)))
  .map(([p, src]) => ({ name: p.split("/").pop()!, src }));

const program = parseProgram(files);
if (program.warnings.length) console.warn("[rpy] предупреждения разбора:\n" + program.warnings.join("\n"));
const engine = new Engine(program);

type Overlay = null | "pause" | "save" | "load" | "settings" | "history";

function plain(text: string) {
  return parseRich(text)
    .map((s) => s.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export default function App() {
  const view = useSyncExternalStore(engine.subscribe, engine.getView);
  const settings = useSettings();
  const [screen, setScreen] = useState<"title" | "game">("title");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [backTo, setBackTo] = useState<Overlay>(null);
  const open = (o: Overlay) => {
    setBackTo(overlay === "pause" ? "pause" : null);
    setOverlay(o);
  };
  const closeSub = () => setOverlay(screen === "game" ? backTo : null);
  const [auto, setAuto] = useState(false);
  const [skip, setSkip] = useState(false);
  const [ctrl, setCtrl] = useState(false);
  const [hideUi, setHideUi] = useState(false);
  const [u, setU] = useState(0.8);
  const [hasAuto, setHasAuto] = useState(() => !!readSlot("auto"));
  const [portrait, setPortrait] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const dlgRef = useRef<DialogueHandle>(null);
  const seenBefore = useRef(false);

  // --- размер сцены -> unitless --u ------------------------------------------------
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const apply = () => {
      const w = el.getBoundingClientRect().width;
      const v = w / 1920;
      el.style.setProperty("--u", String(v));
      setU(v);
      setPortrait(window.innerHeight > window.innerWidth * 1.15);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    window.addEventListener("resize", apply);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [screen]);

  useShake(view.transition, shakeRef, u);

  // --- автосохранение ---------------------------------------------------------------
  useEffect(() => {
    engine.onPending = (save) => {
      const v = engine.getView();
      const slot: SaveSlot = {
        data: save,
        ts: Date.now(),
        snippet: v.say ? plain(v.say.text).slice(0, 90) : v.menu?.caption ?? "…",
        who: v.say?.name ?? null,
        bg: keyOfSrc(v.stage.bg?.src),
      };
      writeSlot("auto", slot);
      setHasAuto(true);
    };
  }, []);

  // --- MainMenu() из сценария ---
  useEffect(() => {
    engine.onMainMenu = () => {
      setOverlay(null);
      setAuto(false);
      setSkip(false);
      setScreen("title");
    };
  }, []);

  // --- «прочитано» ----------------------------------------------------------------------
  const sayId = view.say?.id;
  useEffect(() => {
    if (!sayId) return;
    seenBefore.current = isSeen(sayId);
    markSeen(sayId);
  }, [sayId, view.rev]);

  // --- пропуск ----------------------------------------------------------------------------
  const skipping = (skip || ctrl) && screen === "game" && !overlay;
  useEffect(() => {
    engine.fast = skipping;
    if (skipping) engine.skipWait();
  }, [skipping]);
  useEffect(() => {
    if (!skipping) return;
    const t = setInterval(() => {
      const v = engine.getView();
      if (v.menu || v.screen || v.phone?.pending || v.ended) {
        setSkip(false);
        return;
      }
      if (v.say) {
        if (getSettings().skipUnseen || seenBefore.current) engine.advance();
        else setSkip(false);
      } else if (v.clickToContinue || v.timed) engine.advance();
    }, 45);
    return () => clearInterval(t);
  }, [skipping]);

  // --- действия ----------------------------------------------------------------------------
  const startNew = () => {
    unlockAudio();
    setOverlay(null);
    setAuto(false);
    setSkip(false);
    setHideUi(false);
    setScreen("game");
    engine.start();
  };
  const loadSlot = useCallback((slot: SaveSlot) => {
    unlockAudio();
    setOverlay(null);
    setAuto(false);
    setSkip(false);
    setHideUi(false);
    setScreen("game");
    engine.start(slot.data);
  }, []);
  const toTitle = () => {
    engine.stop();
    setOverlay(null);
    setAuto(false);
    setSkip(false);
    setScreen("title");
  };
  const canSave = !!(view.say || view.menu || view.screen || view.clickToContinue || view.phone?.pending);
  const doSave = (id: string) => {
    if (!canSave) return;
    const v = engine.getView();
    writeSlot(id, {
      data: engine.snapshot(),
      ts: Date.now(),
      snippet: v.say ? plain(v.say.text).slice(0, 90) : v.menu?.caption ?? "…",
      who: v.say?.name ?? null,
      bg: keyOfSrc(v.stage.bg?.src),
    });
  };
  const history: HistoryEntry[] = overlay === "history" ? engine.getHistory().slice(-200) : [];

  const stageClick = () => {
    if (screen !== "game" || overlay) return;
    if (hideUi) {
      setHideUi(false);
      return;
    }
    if (view.say) dlgRef.current?.click();
    else if (view.clickToContinue || view.timed) engine.advance();
  };

  // --- клавиатура -----------------------------------------------------------------------------
  const stateRef = useRef({ screen, overlay, view, hideUi });
  stateRef.current = { screen, overlay, view, hideUi };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === "Control") setCtrl(true);
      if (s.screen !== "game") return;
      if (e.key === "Escape") {
        e.preventDefault();
        setOverlay((o) => (o ? null : "pause"));
        return;
      }
      if (s.overlay) return;
      if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") {
        e.preventDefault();
        if (s.hideUi) setHideUi(false);
        else if (s.view.say) dlgRef.current?.click();
        else if (s.view.clickToContinue || s.view.timed) engine.advance();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        engine.rollback();
      } else if (e.key.toLowerCase() === "h") setHideUi((h) => !h);
      else if (e.key.toLowerCase() === "a") setAuto((a) => !a);
      else if (e.key.toLowerCase() === "l") setOverlay("history");
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "Control") setCtrl(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // --- параллакс -------------------------------------------------------------------------------
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" || !innerRef.current || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    innerRef.current.style.setProperty("--px", x.toFixed(3));
    innerRef.current.style.setProperty("--py", y.toFixed(3));
  };

  const vrOn = settings.vr;
  const ui = useMemo(() => !hideUi && !view.transition, [hideUi, view.transition]);

  return (
    <div className="app-root" onContextMenu={(e) => e.preventDefault()}>
      {screen === "title" ? (
        <TitleScreen
          hasAuto={hasAuto}
          onNew={startNew}
          onContinue={() => {
            const s = readSlot("auto");
            if (s) loadSlot(s);
          }}
          onLoad={() => {
            unlockAudio();
            open("load");
          }}
          onSettings={() => open("settings")}
        />
      ) : (
        <UCtx.Provider value={u}>
          <div
            ref={stageRef}
            className={`stage ${view.screen ? "has-screen" : ""}`}
            onClick={stageClick}
            onPointerMove={onMove}
            onContextMenu={(e) => {
              e.preventDefault();
              setOverlay((o) => (o ? null : "pause"));
            }}
          >
            <div ref={shakeRef} className="stage-shake">
              <div ref={innerRef} className="stage-inner">
                <StageLayers stage={view.stage} />
                {view.transition && <TransitionLayer key={view.transition.id} t={view.transition} />}
                {view.phone && <PhoneLayer phone={view.phone} onAct={engine.phoneAct} />}
                {view.screen && <ScreenOverlay key={view.screen.name + view.rev} nodes={view.screen.nodes} onActivate={engine.activate} />}
              </div>
            </div>

            {settings.grain && <FilmOverlay intensity={view.stage.layers.some((l) => l.fx.includes("film")) ? 1.8 : 1} />}
            {vrOn && (
              <>
                <div className="vr-vignette" />
                <div className="vr-scan" />
                <div className="vr-hud tl">
                  <span className="blink-dot" /> LINK 08
                </div>
                <div className="vr-hud tr">{auto ? "AUTO" : skipping ? "SKIP ▶▶" : "SYNC 100%"}</div>
              </>
            )}

            {view.cutscene && <Cutscene name={view.cutscene} />}

            {ui && view.say && !view.cutscene && (
              <DialogueBox
                ref={dlgRef}
                say={view.say}
                cps={settings.textSpeed}
                auto={auto}
                skip={skipping}
                opacity={settings.dialogOpacity}
                onAdvance={engine.advance}
              />
            )}
            {ui && view.menu && <Choices caption={view.menu.caption} items={view.menu.items} onChoose={engine.choose} />}
            {ui && view.clickToContinue && !view.say && !view.stage.layers.some((l) => l.kind === "text") && <div className="click-hint">нажмите, чтобы продолжить</div>}

            {ui && !view.ended && (
              <QuickMenu
                auto={auto}
                skip={skip}
                canBack={engine.canRollback}
                onBack={engine.rollback}
                onHistory={() => open("history")}
                onAuto={() => {
                  setAuto((a) => !a);
                  setSkip(false);
                }}
                onSkip={() => {
                  setSkip((s) => !s);
                  setAuto(false);
                }}
                onSave={() => open("save")}
                onLoad={() => open("load")}
                onSettings={() => open("settings")}
                onHide={() => setHideUi(true)}
                onMenu={() => setOverlay("pause")}
              />
            )}
            {view.ended && <EndCard onTitle={toTitle} onBack={() => { const s = readSlot("auto"); if (s) loadSlot(s); else toTitle(); }} />}
          </div>
        </UCtx.Provider>
      )}

      {portrait && screen === "game" && <div className="rotate-hint">Для комфортной игры поверните устройство</div>}

      {overlay === "pause" && (
        <PauseMenu
          onResume={() => setOverlay(null)}
          onSave={() => open("save")}
          onLoad={() => open("load")}
          onSettings={() => open("settings")}
          onHistory={() => open("history")}
          onTitle={toTitle}
        />
      )}
      {overlay === "save" && (
        <SaveLoad mode="save" canSave={canSave} onClose={closeSub} onSave={doSave} onLoad={loadSlot} />
      )}
      {overlay === "load" && (
        <SaveLoad mode="load" canSave={canSave} onClose={closeSub} onSave={doSave} onLoad={loadSlot} />
      )}
      {overlay === "settings" && <SettingsPanel onClose={closeSub} />}
      {overlay === "history" && <HistoryPanel entries={history} onClose={closeSub} />}
    </div>
  );
}

