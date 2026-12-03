import type { SaveData } from "../engine/runtime";

export interface SaveSlot {
  data: SaveData;
  ts: number;
  snippet: string;
  who: string | null;
  bg: string | null; // ключ ассета для миниатюры
}

const PREFIX = "ageless-fall/slot/";
export const SLOT_COUNT = 9;

export function readSlot(id: string): SaveSlot | null {
  try {
    const raw = localStorage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as SaveSlot) : null;
  } catch {
    return null;
  }
}

export function writeSlot(id: string, slot: SaveSlot) {
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify(slot));
  } catch (e) {
    console.warn("Не удалось сохранить", e);
  }
}

export function deleteSlot(id: string) {
  localStorage.removeItem(PREFIX + id);
}

export function formatTs(ts: number) {
  const d = new Date(ts);
  return d.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
