import { sb } from './supabase';
import { currentStudent, snapshotGame } from './student';

/** One thing that happened while playing (see the events table in supabase/schema.sql). */
export interface GameEvent {
  kind: 'answer' | 'hint' | 'find' | 'flag' | 'mission' | 'beat' | 'practice';
  zone?: string;
  subject?: 'Math' | 'Science' | 'History' | 'Detective';
  item?: string;
  correct?: boolean;
  detail?: Record<string, unknown>;
  at?: string;
}

const QUEUE = 'te-event-queue';
let queue: GameEvent[] = (() => { try { return JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as GameEvent[]; } catch { return []; } })();
let stateDirty = true;
let sending = false;

function persist() { try { localStorage.setItem(QUEUE, JSON.stringify(queue.slice(-2000))); } catch { /* storage full */ } }

/** Records an event for the teacher's dashboard (only while a student is signed in). */
export function track(e: GameEvent) {
  if (!currentStudent()) return;
  queue.push({ ...e, at: new Date().toISOString() });
  persist();
  stateDirty = true;
  if (queue.length >= 40) void flush();
}

/** Sends queued events and the saved game. Kept on the device and retried if the network is down. */
export async function flush() {
  const s = currentStudent(), c = sb();
  if (!s || !c || sending || (!queue.length && !stateDirty)) return;
  sending = true;
  const batch = queue.slice(0, 200);
  try {
    const { error } = await c.rpc('student_sync', { p_token: s.token, p_events: batch, p_state: stateDirty ? snapshotGame() : null });
    if (error) throw error;
    queue = queue.slice(batch.length); persist(); stateDirty = false;
  } catch (err) {
    if (String((err as Error).message ?? err).includes('signed-out')) { localStorage.removeItem('te-student'); queue = []; persist(); }
  } finally { sending = false; }
}

/**
 * Minutes played: one "beat" each minute while the game is on screen and the player has done
 * something in the last 2 minutes (in the headset, being in VR counts as playing).
 */
export function startTracking(getZone: () => string, inVR: () => boolean) {
  let lastInput = Date.now();
  const touch = () => { lastInput = Date.now(); };
  for (const ev of ['pointerdown', 'keydown', 'pointermove', 'wheel']) window.addEventListener(ev, touch, { passive: true });
  const beat = window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (!inVR() && Date.now() - lastInput > 120_000) return;
    track({ kind: 'beat', zone: getZone() });
  }, 60_000);
  const send = window.setInterval(() => void flush(), 20_000);
  const hide = () => { if (document.visibilityState === 'hidden') void flush(); };
  document.addEventListener('visibilitychange', hide);
  void flush();
  return () => { window.clearInterval(beat); window.clearInterval(send); document.removeEventListener('visibilitychange', hide); };
}

/** Marks the saved game as changed so it is sent with the next batch. */
export function gameChanged() { stateDirty = true; }
