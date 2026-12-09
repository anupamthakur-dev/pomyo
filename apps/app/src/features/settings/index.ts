import type { KeyValueStorage } from "../storage/guest/contracts";

export interface Preferences {
  timer: { durations: { focus: number; shortBreak: number; longBreak: number }; flow: boolean };
  sound: { muted: boolean; volume: number; cue: "bell" | "soft" };
}

const defaults: Preferences = {
  timer: { durations: { focus: 1500, shortBreak: 300, longBreak: 900 }, flow: false },
  sound: { muted: false, volume: 0.5, cue: "soft" },
};

function validate(value: Preferences) {
  for (const key of ["focus", "shortBreak", "longBreak"] as const) {
    const seconds = value.timer.durations[key];
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400) throw Error("Duration must be 1–86400 seconds.");
  }
  const { volume, cue, muted } = value.sound;
  if (!Number.isFinite(volume) || volume < 0 || volume > 1 || !["bell", "soft"].includes(cue)
    || typeof muted !== "boolean" || typeof value.timer.flow !== "boolean") throw Error("Invalid preferences.");
}

export class Settings {
  private listeners = new Set<() => void>();
  private value = structuredClone(defaults);
  private storage: KeyValueStorage;
  revision = 0;
  constructor(storage: KeyValueStorage) {
    this.storage = storage;
    try {
      const saved = JSON.parse(storage.getItem("pomyo.preferences.v1") ?? "null");
      if (!saved) return;
      const next = {
        timer: { ...defaults.timer, ...saved.timer, durations: { ...defaults.timer.durations, ...saved.timer?.durations } },
        sound: { ...defaults.sound, ...saved.sound },
      };
      validate(next);
      this.value = next;
    } catch { /* Use defaults for unreadable preferences. */ }
  }
  getSnapshot = () => this.value;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  save = (draft: Preferences) => {
    const next = structuredClone(draft);
    validate(next);
    this.storage.setItem("pomyo.preferences.v1", JSON.stringify(next));
    this.value = next;
    this.revision++;
    this.listeners.forEach(fn => fn());
  };
}
