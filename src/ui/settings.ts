import { useSyncExternalStore } from "react";

export interface Settings {
  textSpeed: number; // символов в секунду (0 = мгновенно)
  autoDelay: number; // секунд после окончания текста
  music: number; // 0..1
  sfx: number; // 0..1
  grain: boolean;
  vr: boolean; // VR-оверлей (виньетка, сетка, блики)
  skipUnseen: boolean;
  dialogOpacity: number; // 0.4..1
}

const DEFAULTS: Settings = {
  textSpeed: 55,
  autoDelay: 1.6,
  music: 0.5,
  sfx: 0.6,
  grain: true,
  vr: true,
  skipUnseen: false,
  dialogOpacity: 0.86,
};

const KEY = "ageless-fall/settings";
let state: Settings = { ...DEFAULTS };
try {
  const raw = localStorage.getItem(KEY);
  if (raw) state = { ...DEFAULTS, ...JSON.parse(raw) };
} catch {
  /* ignore */
}

const listeners = new Set<() => void>();

export function setSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export const getSettings = () => state;

export function useSettings(): Settings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
}

// ---- «прочитанный» текст ----------------------------------------------------------
const SEEN_KEY = "ageless-fall/seen";
let seen = new Set<string>();
try {
  seen = new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"));
} catch {
  /* ignore */
}
let seenDirty = false;
export const isSeen = (id: string) => seen.has(id);
export function markSeen(id: string) {
  if (seen.has(id)) return;
  seen.add(id);
  seenDirty = true;
}
setInterval(() => {
  if (!seenDirty) return;
  seenDirty = false;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    /* ignore */
  }
}, 3000);
