/** JSON storage that never throws (some Telegram webviews block localStorage). */
export function createStorage(backend) {
  return {
    get(key, fallback) {
      try { const v = backend?.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) {
      try { backend?.setItem(key, JSON.stringify(value)); } catch { /* not saved, game goes on */ }
    },
  };
}
let ls; try { ls = globalThis.localStorage; } catch { ls = undefined; }
export const storage = createStorage(ls);
export const DEFAULT_SETTINGS = { control: 'A', sound: true, level: 'tb', fullscreen: false, power: 3, char: 'linh', opp: 'khang', court: 'park', view: 'cam', outfit: 'goc', oppOutfit: 'goc' };
