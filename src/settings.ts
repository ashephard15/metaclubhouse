/** Player settings from the title screen: volumes (0-1) and a quick mute. Saved on this device. */
export interface Settings { voice: number; sfx: number; muted: boolean }
const KEY = 'te-settings';
const listeners = new Set<(s: Settings) => void>();

export function getSettings(): Settings {
  try { return { voice: 1, sfx: 0.8, muted: false, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; }
  catch { return { voice: 1, sfx: 0.8, muted: false }; }
}
export function setSettings(patch: Partial<Settings>) {
  const s = { ...getSettings(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
  for (const l of listeners) l(s);
  return s;
}
export function onSettings(fn: (s: Settings) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
