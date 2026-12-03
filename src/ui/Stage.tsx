import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { atlToKeyframes } from "../engine/atl";
import { getMask, keyOfSrc, PASTED_ITEMS } from "../engine/assets";
import type { HotspotData } from "../engine/glow";
import type { ActiveTransition, LayerState, ResolvedNode, StageState } from "../engine/runtime";
import { RichText, parseRich } from "./rich";
import { sfx } from "./audio";

export const UCtx = createContext(0.8);

// ---------------------------------------------------------------------------
// Слои
// ---------------------------------------------------------------------------

function FrameImg({ frames, loop }: { frames: { src: string; pause: number }[]; loop?: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (frames.length < 2) return;
    let idx = 0;
    let t: number;
    const step = () => {
      const wait = (frames[idx].pause || 0.1) * 1000;
      t = window.setTimeout(() => {
        idx++;
        if (idx >= frames.length) {
          if (!loop) return;
          idx = 0;
        }
        setI(idx);
        step();
      }, wait);
    };
    step();
    return () => clearTimeout(t);
  }, [frames, loop]);
  return <img src={frames[i].src} className="layer-img" draggable={false} alt="" />;
}

const LayerView = memo(function LayerView({ layer, frozen }: { layer: LayerState; frozen?: boolean }) {
  const u = useContext(UCtx);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (frozen || !layer.anim || !ref.current) return;
    const k = atlToKeyframes(layer.anim, u);
    if (!k) return;
    const a = ref.current.animate(k.frames as unknown as Keyframe[], {
      duration: k.duration,
      iterations: layer.anim.repeat === "inf" ? Infinity : layer.anim.repeat,
      fill: "forwards",
    });
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer.seq, frozen]);

  const fxClass = layer.fx.map((f) => `fx-${f}`).join(" ");
  const isBg = layer.tag === "bg";

  if (layer.kind === "text") {
    const p = layer.pos ?? { x: 0.5, y: 0.5 };
    const style: CSSProperties = {
      left: `${p.x * 100}%`,
      top: `${p.y * 100}%`,
      transform: `translate(${-p.x * 100}%, ${-p.y * 100}%)`,
    };
    return (
      <div ref={ref} className={`layer ${fxClass}`}>
        <div className="stage-text" style={style}>
          <RichText segs={parseRich(layer.text ?? "", false)} scaleSize />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`layer ${isBg ? "layer-bg" : "layer-sprite"} ${fxClass} ${layer.fx.includes("origin-bottom") ? "origin-b" : ""} ${
        layer.anim && !frozen ? "layer-anim" : ""
      }`}
    >
      {layer.kind === "color" ? (
        <div className="absolute inset-0" style={{ background: layer.color }} />
      ) : layer.frames ? (
        <FrameImg frames={layer.frames} loop={layer.loop} />
      ) : (
        <img src={layer.src} className="layer-img" draggable={false} alt="" />
      )}
      {layer.light === "monitor" && (
        <div className="light-monitor" aria-hidden>
          <i className="lm-wall" />
          <i className="lm-face" />
          <i className="lm-body" />
        </div>
      )}
    </div>
  );
});

export function StageLayers({ stage, frozen }: { stage: StageState; frozen?: boolean }) {
  return (
    <>
      {stage.bg && <LayerView key="bg" layer={stage.bg} frozen={frozen} />}
      {stage.layers.map((l) => (
        <LayerView key={l.tag} layer={l} frozen={frozen} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Переходы
// ---------------------------------------------------------------------------

export function TransitionLayer({ t }: { t: ActiveTransition }) {
  const ref = useRef<HTMLDivElement>(null);
  const colorRef = useRef<HTMLDivElement>(null);
  const { spec } = t;

  useLayoutEffect(() => {
    const dur = spec.dur * 1000;
    const anims: Animation[] = [];
    if (spec.kind === "dissolve" && ref.current) {
      anims.push(ref.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: "ease-in-out", fill: "forwards" }));
    } else if (spec.kind === "fade" && ref.current && colorRef.current) {
      const p1 = spec.out / spec.dur;
      const p2 = (spec.out + spec.hold) / spec.dur;
      anims.push(
        ref.current.animate(
          [
            { opacity: 1, offset: 0 },
            { opacity: 1, offset: Math.max(0, p1 - 0.001) },
            { opacity: 0, offset: p1 },
            { opacity: 0, offset: 1 },
          ],
          { duration: dur, fill: "forwards" },
        ),
        colorRef.current.animate(
          [
            { opacity: 0, offset: 0 },
            { opacity: 1, offset: p1 },
            { opacity: 1, offset: p2 },
            { opacity: 0, offset: 1 },
          ],
          { duration: dur, fill: "forwards", easing: "linear" },
        ),
      );
    } else if (spec.kind === "flash" && colorRef.current) {
      anims.push(
        colorRef.current.animate([{ opacity: 0.95 }, { opacity: 0.95, offset: 0.15 }, { opacity: 0 }], {
          duration: dur,
          easing: "ease-out",
          fill: "forwards",
        }),
      );
    }
    return () => anims.forEach((a) => a.cancel());
  }, [t.id, spec]);

  if (spec.kind === "shake") return null;
  return (
    <>
      {(spec.kind === "dissolve" || spec.kind === "fade") && (
        <div ref={ref} className="absolute inset-0 pointer-events-none" style={{ zIndex: 5 }}>
          <StageLayers stage={t.from} frozen />
        </div>
      )}
      {(spec.kind === "fade" || spec.kind === "flash") && (
        <div
          ref={colorRef}
          className="absolute inset-0 pointer-events-none"
          style={{ background: spec.color, zIndex: 6, opacity: 0 }}
        />
      )}
    </>
  );
}

export function useShake(t: ActiveTransition | null, ref: React.RefObject<HTMLElement | null>, u: number) {
  useEffect(() => {
    if (!t || t.spec.kind !== "shake" || !ref.current) return;
    sfx.punch();
    const amp = 22 * u * 1.25;
    const prop = t.spec.axis === "y" ? "translateY" : "translateX";
    const a = ref.current.animate(
      [0, -1, 0.8, -0.6, 0.4, -0.2, 0].map((m, i, arr) => ({ transform: `${prop}(${m * amp}px)`, offset: i / (arr.length - 1) })),
      { duration: t.spec.dur * 1000, easing: "ease-out" },
    );
    return () => a.cancel();
  }, [t?.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ---------------------------------------------------------------------------
// Интерактивные экраны (call screen)
// ---------------------------------------------------------------------------

function collect(nodes: ResolvedNode[], out: ResolvedNode[] = []) {
  for (const n of nodes) {
    if (n.type === "image") out.push(n);
    if (n.children) collect(n.children, out);
  }
  return out;
}

function parsePair(v?: string): [number, number] | null {
  if (!v) return null;
  const m = v.replace(/[()]/g, "").split(",").map((x) => parseFloat(x));
  return m.length >= 2 && m.every((x) => !isNaN(x)) ? [m[0], m[1]] : null;
}

function placeStyle(p: Record<string, string>): CSSProperties {
  const st: CSSProperties = { position: "absolute" };
  const align = parsePair(p.align);
  const xa = p.xalign !== undefined ? parseFloat(p.xalign) : align?.[0];
  const ya = p.yalign !== undefined ? parseFloat(p.yalign) : align?.[1];
  const pos = parsePair(p.pos);
  if (pos) {
    st.left = `${(pos[0] / 1920) * 100}%`;
    st.top = `${(pos[1] / 1080) * 100}%`;
  } else {
    st.left = `${(xa ?? 0.5) * 100}%`;
    st.top = `${(ya ?? 0.5) * 100}%`;
    st.transform = `translate(${-(xa ?? 0.5) * 100}%, ${-(ya ?? 0.5) * 100}%)`;
  }
  return st;
}

function VrButton({ node, onActivate }: { node: ResolvedNode; onActivate: (i: number) => void }) {
  const size = parseFloat(node.props.text_size ?? "40");
  return (
    <button
      className="vr-btn pointer-events-auto"
      style={{ fontSize: `max(13px, calc(var(--u) * ${size * 0.58}px))` }}
      onMouseEnter={sfx.hover}
      onClick={(e) => {
        e.stopPropagation();
        sfx.confirm();
        onActivate(node.idx!);
      }}
    >
      <span>{node.label}</span>
    </button>
  );
}

function renderButtons(nodes: ResolvedNode[], onActivate: (i: number) => void, top = true): React.ReactNode {
  return nodes.map((n, i) => {
    if (n.type === "text") {
      return top ? (
        <div key={i} style={placeStyle(n.props)}>
          <VrButton node={n} onActivate={onActivate} />
        </div>
      ) : (
        <VrButton key={i} node={n} onActivate={onActivate} />
      );
    }
    if (n.type === "box") {
      const gap = parseFloat(n.props.spacing ?? "20");
      return (
        <div
          key={i}
          className="flex flex-wrap justify-center items-center pointer-events-none"
          style={{
            ...placeStyle(n.props),
            flexDirection: n.props.dir === "col" ? "column" : "row",
            gap: `calc(var(--u) * ${gap}px)`,
            maxWidth: "96%",
          }}
        >
          {renderButtons(n.children ?? [], onActivate, false)}
        </div>
      );
    }
    return null;
  });
}

function GlowCanvas({ frame, className }: { frame: ImageData; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!;
    c.width = frame.width;
    c.height = frame.height;
    c.getContext("2d")!.putImageData(frame, 0, 0);
  }, [frame]);
  return <canvas ref={ref} className={className} />;
}

/** Подсветка предмета: тонкая кромка + гало снаружи (строится из маски), сам предмет не перерисовывается. */
function Hotspot({ src, data, hot }: { src: string; data?: HotspotData; hot: boolean }) {
  const pasted = PASTED_ITEMS.has(keyOfSrc(src) ?? "");
  return (
    <div className={`hs ${hot ? "hs-on" : ""}`}>
      {pasted && <img src={src} className="layer-img" draggable={false} alt="" />}
      {data && (
        <>
          <div className="hs-idle">
            <div className="hs-pulse">
              <GlowCanvas frame={data.idle} className="hs-canvas" />
            </div>
          </div>
          <div className="hs-hot">
            <GlowCanvas frame={data.hot} className="hs-canvas" />
          </div>
        </>
      )}
    </div>
  );
}

export function ScreenOverlay({ nodes, onActivate }: { nodes: ResolvedNode[]; onActivate: (i: number) => void }) {
  const spots = collect(nodes);
  const [masks, setMasks] = useState<Record<number, HotspotData>>({});
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    spots.forEach((s) => {
      getMask(s.src!).then((m) => alive && setMasks((o) => ({ ...o, [s.idx!]: m })));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes]);

  const hit = (e: React.PointerEvent) => {
    const r = boxRef.current!.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    for (let k = spots.length - 1; k >= 0; k--) {
      const m = masks[spots[k].idx!];
      if (!m) continue;
      const cx = Math.floor(nx * m.w);
      const cy = Math.floor(ny * m.h);
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
          if (m.data[(y * m.w + x) * 4 + 3] > 40) return spots[k].idx!;
        }
    }
    return null;
  };

  return (
    <>
      <div className="absolute inset-0" style={{ zIndex: 20 }}>
        {spots.map((s) => (
          <Hotspot key={s.idx} src={s.src!} data={masks[s.idx!]} hot={hover === s.idx} />
        ))}
      </div>
      <div
        ref={boxRef}
        className="absolute inset-0"
        style={{ zIndex: 21, cursor: hover !== null ? "pointer" : "default", touchAction: "manipulation" }}
        onPointerMove={(e) => {
          const h = hit(e);
          if (h !== hover) {
            setHover(h);
            if (h !== null) sfx.hover();
          }
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const h = hit(e as unknown as React.PointerEvent);
          if (h !== null) {
            e.stopPropagation();
            sfx.confirm();
            onActivate(h);
          }
        }}
      />
      <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 22 }}>
        {renderButtons(nodes, onActivate)}
      </div>
    </>
  );
}
