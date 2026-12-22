/**
 * Процедурный звук (WebAudio): мягкий осенний «VR-дрон» и UI-звуки.
 * Аудиофайлов в проекте пока нет, поэтому всё синтезируется на лету.
 */
import { getSettings } from "./settings";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let started = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(master);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function startAmbient() {
  const c = ensure();
  if (!c || started || !musicGain) return;
  started = true;
  // аккорд Am(add9) — тёплый, слегка тревожный
  const notes = [110, 164.81, 220, 261.63, 329.63];
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  lp.Q.value = 0.6;
  lp.connect(musicGain);
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 380;
  lfo.connect(lfoGain);
  lfoGain.connect(lp.frequency);
  lfo.start();
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    o.type = i % 2 ? "triangle" : "sine";
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 14;
    const g = c.createGain();
    g.gain.value = 0.05 / (1 + i * 0.35);
    const trem = c.createOscillator();
    const tg = c.createGain();
    trem.frequency.value = 0.05 + Math.random() * 0.12;
    tg.gain.value = g.gain.value * 0.6;
    trem.connect(tg);
    tg.connect(g.gain);
    trem.start();
    o.connect(g);
    g.connect(lp);
    o.start();
  });
  // редкие «колокольчики»
  const bell = () => {
    if (!ctx || !musicGain) return;
    const f = [659.25, 783.99, 880, 987.77][Math.floor(Math.random() * 4)];
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 4);
    o.connect(g);
    g.connect(musicGain);
    o.start();
    o.stop(ctx.currentTime + 4.2);
    setTimeout(bell, 4000 + Math.random() * 7000);
  };
  setTimeout(bell, 2500);
  applyVolumes();
}

export function applyVolumes() {
  if (!ctx || !musicGain) return;
  musicGain.gain.setTargetAtTime(getSettings().music * 0.9, ctx.currentTime, 0.4);
}

function blip(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.08, slide = 0) {
  const c = ensure();
  if (!c || !master) return;
  const v = getSettings().sfx;
  if (v <= 0) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(vol * v, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g);
  g.connect(master);
  o.start();
  o.stop(c.currentTime + dur + 0.02);
}

function noise(dur: number, vol = 0.05, freq = 1800) {
  const c = ensure();
  if (!c || !master) return;
  const v = getSettings().sfx;
  if (v <= 0) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol * v;
  s.connect(f);
  f.connect(g);
  g.connect(master);
  s.start();
}

export const sfx = {
  hover: () => blip(880, 0.06, "sine", 0.025),
  click: () => blip(520, 0.09, "triangle", 0.07, 160),
  confirm: () => {
    blip(523, 0.12, "triangle", 0.06);
    setTimeout(() => blip(784, 0.18, "triangle", 0.06), 70);
  },
  back: () => blip(420, 0.1, "triangle", 0.05, -120),
  advance: () => blip(300, 0.04, "sine", 0.02),
  glitch: () => noise(0.18, 0.08, 2600),
  punch: () => {
    blip(90, 0.18, "sine", 0.2, -40);
    noise(0.1, 0.1, 500);
  },
  whoosh: () => noise(0.5, 0.04, 900),
  /** нажатие кнопки старого телефона */
  keypress: () => blip(760, 0.045, "square", 0.03),
  /** гудок/рингтон старой трубки: две короткие «пищалки» */
  ring: () => {
    [0, 0.16, 0.5, 0.66].forEach((t, i) => setTimeout(() => blip(i % 2 ? 1480 : 1244, 0.11, "square", 0.028), t * 1000));
  },
};

export function unlockAudio() {
  ensure();
  startAmbient();
}
