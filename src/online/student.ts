import { sb } from './supabase';

/** The 9 pictures a picture password is made from (3 in order). */
export const PICS = [
  { id: 'whale', label: 'Whale', emoji: '🐋' },
  { id: 'ankh', label: 'Ankh', emoji: '☥' },
  { id: 'sun', label: 'Sun', emoji: '☀️' },
  { id: 'scarab', label: 'Beetle', emoji: '🪲' },
  { id: 'pyramid', label: 'Pyramid', emoji: '🔺' },
  { id: 'camel', label: 'Camel', emoji: '🐪' },
  { id: 'cat', label: 'Cat', emoji: '🐈' },
  { id: 'fish', label: 'Fish', emoji: '🐟' },
  { id: 'star', label: 'Star', emoji: '⭐' },
] as const;
export type PicId = (typeof PICS)[number]['id'];

export interface StudentSession { token: string; id: string; name: string; avatar: string; classCode: string }
const KEY = 'te-student';

export function currentStudent(): StudentSession | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as StudentSession | null; } catch { return null; }
}

export async function classRoster(code: string) {
  const c = sb(); if (!c) throw new Error('offline');
  const { data, error } = await c.rpc('class_roster', { p_code: code.trim().toUpperCase() });
  if (error) throw error;
  return (data ?? []) as { id: string | null; display_name: string; avatar: string; class_name: string }[];
}

/** Saved-game keys that travel with the student's account. */
const GAME_KEYS = /^time-explorers-(?!voice-on)/;
export function snapshotGame(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (GAME_KEYS.test(k)) out[k] = localStorage.getItem(k)!; }
  return out;
}
function restoreGame(state: Record<string, string> | null) {
  for (const k of Object.keys(snapshotGame())) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(state ?? {})) if (GAME_KEYS.test(k) && typeof v === 'string') localStorage.setItem(k, v);
}

/** Signs in: on success the student's saved game replaces whatever was on this device. */
export async function studentLogin(code: string, id: string, pics: PicId[]): Promise<'ok' | 'wrong' | 'locked'> {
  const c = sb(); if (!c) throw new Error('offline');
  const { data, error } = await c.rpc('student_login', { p_code: code.trim().toUpperCase(), p_student: id, p_pics: pics.join(',') });
  if (error) { if (error.message.includes('locked')) return 'locked'; throw error; }
  const r = data as { ok: boolean; token: string; id: string; name: string; avatar: string; state: Record<string, string> };
  if (!r.ok) return 'wrong';
  restoreGame(r.state);
  localStorage.setItem(KEY, JSON.stringify({ token: r.token, id: r.id, name: r.name, avatar: r.avatar, classCode: code.trim().toUpperCase() } satisfies StudentSession));
  return 'ok';
}

export async function studentLogout() {
  const s = currentStudent();
  localStorage.removeItem(KEY);
  restoreGame(null); // the next player starts fresh on this device
  const c = sb();
  if (s && c) await c.rpc('student_logout', { p_token: s.token });
}

/** A practice mission the teacher sent. */
export interface Assignment { id: string; skill: string; note: string | null; progress: { step: number; scores: number[] }; created_at: string }

/** The signed-in student's open practice missions (none when signed out or offline). */
export async function fetchAssignments(): Promise<Assignment[]> {
  const s = currentStudent(), c = sb();
  if (!s || !c) return [];
  const { data, error } = await c.rpc('student_assignments', { p_token: s.token });
  if (error) return [];
  return ((data ?? []) as Assignment[]).map((a) => ({ ...a, progress: { step: a.progress?.step ?? 0, scores: a.progress?.scores ?? [] } }));
}

/** Saves progress on a mission (kept for a later retry if the network is down). */
export async function savePractice(id: string, progress: { step: number; scores: number[] }, done: boolean) {
  const s = currentStudent(), c = sb();
  if (!s || !c) return;
  const { error } = await c.rpc('student_practice', { p_token: s.token, p_assignment: id, p_progress: progress, p_done: done });
  if (error) {
    try { localStorage.setItem(`te-practice-${id}`, JSON.stringify({ progress, done })); } catch { /* storage full */ }
  } else localStorage.removeItem(`te-practice-${id}`);
}
