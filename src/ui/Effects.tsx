import { useEffect, useRef } from "react";

/** Старая плёнка: зерно, пылинки, царапины и мерцание (замена шейдера old_film). */
export function FilmOverlay({ intensity = 1 }: { intensity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const W = 384;
    const H = 216;
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(W, H);
    let alive = true;
    let last = 0;
    let scratchX = -1;
    let scratchLife = 0;
    const draw = (now: number) => {
      if (!alive) return;
      requestAnimationFrame(draw);
      if (now - last < 1000 / 14) return;
      last = now;
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() * 255;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 20 * intensity;
      }
      ctx.putImageData(img, 0, 0);
      // пылинки
      const specks = 2 + Math.floor(Math.random() * 4);
      for (let s = 0; s < specks; s++) {
        ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,240,210,.45)" : "rgba(10,5,0,.5)";
        const r = Math.random() * 1.4 + 0.3;
        ctx.beginPath();
        ctx.arc(Math.random() * W, Math.random() * H, r, 0, 6.283);
        ctx.fill();
      }
      // волосок / царапина
      if (scratchLife <= 0 && Math.random() < 0.05) {
        scratchX = Math.random() * W;
        scratchLife = 2 + Math.floor(Math.random() * 3);
      }
      if (scratchLife > 0) {
        scratchLife--;
        ctx.strokeStyle = "rgba(255,235,200,.28)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(scratchX, 0);
        ctx.lineTo(scratchX + (Math.random() - 0.5) * 3, H);
        ctx.stroke();
      }
    };
    requestAnimationFrame(draw);
    return () => {
      alive = false;
    };
  }, [intensity]);
  return <canvas ref={ref} className="film-canvas" />;
}

/** Падающие осенние листья (титульный экран и меню) */
export function Leaves({ count = 38 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    let w = 0;
    let h = 0;
    const resize = () => {
      const r = c.getBoundingClientRect();
      w = c.width = Math.floor(r.width);
      h = c.height = Math.floor(r.height);
    };
    resize();
    window.addEventListener("resize", resize);
    const palette = ["#e8742a", "#d1481f", "#f2a93b", "#b8321e", "#f5c04a", "#9c4a1a"];
    const leaves = Array.from({ length: count }, () => ({
      x: Math.random() * 1.2,
      y: Math.random(),
      s: 6 + Math.random() * 14,
      vy: 0.018 + Math.random() * 0.04,
      vx: -0.01 + Math.random() * 0.03,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 1.5,
      ph: Math.random() * 6.28,
      col: palette[Math.floor(Math.random() * palette.length)],
      depth: 0.4 + Math.random() * 0.6,
    }));
    let alive = true;
    let last = performance.now();
    const loop = (now: number) => {
      if (!alive) return;
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const l of leaves) {
        l.y += l.vy * dt * l.depth * 1.6;
        l.x += (l.vx + Math.sin(now / 1200 + l.ph) * 0.02) * dt;
        l.rot += l.vr * dt;
        if (l.y > 1.1) {
          l.y = -0.1;
          l.x = Math.random() * 1.2;
        }
        const px = l.x * w;
        const py = l.y * h;
        const s = l.s * l.depth * (w / 1400 + 0.4);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(l.rot);
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(l.rot * 1.3)));
        ctx.globalAlpha = 0.35 + l.depth * 0.5;
        ctx.fillStyle = l.col;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.8, s * 0.6, 0, s);
        ctx.bezierCurveTo(-s * 0.8, s * 0.6, -s * 0.9, -s * 0.5, 0, -s);
        ctx.fill();
        ctx.strokeStyle = "rgba(60,20,0,.35)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(0, s);
        ctx.stroke();
        ctx.restore();
      }
    };
    requestAnimationFrame(loop);
    return () => {
      alive = false;
      window.removeEventListener("resize", resize);
    };
  }, [count]);
  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" />;
}
