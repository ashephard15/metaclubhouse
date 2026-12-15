// Writes every line the characters say to scripts/voice/character-lines.json, with each character's voice.
// Run: node scripts/voice/characters.mjs   (then: python3 scripts/voice/gen_characters.py MODEL.onnx VOICES.bin)
import { build } from 'esbuild';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'voice-'));
const out = join(dir, 'characters.mjs');
await build({ entryPoints: ['src/data/characters.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const { CHARACTERS } = await import(pathToFileURL(out).href);
await build({ entryPoints: ['src/data/expedition.ts'], bundle: true, format: 'esm', outfile: join(dir, 'expedition.mjs'), logLevel: 'silent' });
const { HINTS } = await import(pathToFileURL(join(dir, 'expedition.mjs')).href);
const clean = (t) => t.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
const lines = {};
for (const c of CHARACTERS) {
  const add = (key, text) => { lines[`c-${c.id}-${key}`] = { voice: c.voice, speed: c.voiceSpeed ?? 1, character: `${c.name} (${c.role})`, text: clean(text) }; };
  add('greet', c.greeting);
  c.topics.forEach((t, i) => {
    add(`t${i}`, t.say);
    (t.options ?? []).forEach((o, j) => add(`t${i}-o${j}`, o.say));
    if (t.done) add(`t${i}-done`, t.done);
    if (t.progress) add(`t${i}-progress`, t.progress);
  });
  if (c.giftThanks) add('gift', c.giftThanks);
  for (const [key, text] of Object.entries(c.lines ?? {})) add(key, text);
  if (c.id === 'amira') for (const [part, list] of Object.entries(HINTS)) list.forEach((h, n) => add(`hint-${part}-${n}`, h));
}
// hints for every character's place, the phone contacts, and the explorer's own voice (girl and boy)
await build({ entryPoints: ['src/data/hints.ts'], bundle: true, format: 'esm', outfile: join(dir, 'hints.mjs'), logLevel: 'silent' });
const { HINTS_ALL, HINT_DONE } = await import(pathToFileURL(join(dir, 'hints.mjs')).href);
await build({ entryPoints: ['src/data/story.ts'], bundle: true, format: 'esm', outfile: join(dir, 'story.mjs'), logLevel: 'silent' });
const S = await import(pathToFileURL(join(dir, 'story.mjs')).href);
const say = (key, voice, who, text) => { lines[`c-${key}`] = { voice, speed: 1, character: who, text: clean(text) }; };
for (const c of CHARACTERS) {
  for (const h of HINTS_ALL.filter((x) => x.zone === c.zone)) lines[`c-${c.id}-hint-${h.id}`] = { voice: c.voice, speed: c.voiceSpeed ?? 1, character: `${c.name} (${c.role})`, text: clean(h.text) };
  lines[`c-${c.id}-hint-done`] = { voice: c.voice, speed: c.voiceSpeed ?? 1, character: `${c.name} (${c.role})`, text: clean(HINT_DONE) };
}
for (const c of S.CONTACTS) {
  const who = `${c.name} (${c.role}, phone)`;
  say(`phone-${c.id}-greet`, c.voice, who, c.greet);
  say(`phone-${c.id}-bye`, c.voice, who, c.bye);
  if (c.can.includes('hint')) { for (const h of HINTS_ALL) say(`phone-${c.id}-hint-${h.id}`, c.voice, who, h.text); say(`phone-${c.id}-hint-done`, c.voice, who, HINT_DONE); }
  if (c.can.includes('tell')) for (const m of S.MILESTONES) say(`phone-${c.id}-tell-${m.id}`, c.voice, who, c.friend ? m.friend : m.leo);
  if (c.can.includes('science')) for (const [z, t] of Object.entries(S.ZONE_SCIENCE)) say(`phone-${c.id}-science-${z}`, c.voice, who, t);
  if (c.can.includes('math')) for (const [z, t] of Object.entries(S.ZONE_MATH)) say(`phone-${c.id}-math-${z}`, c.voice, who, t);
  if (c.can.includes('stuck')) say(`phone-${c.id}-stuck`, c.voice, who, S.FRIEND_STUCK);
}
// Amira's secret tape: each line recorded separately, then mixed into one recording (scripts/voice/tape_mix.sh)
await build({ entryPoints: ['src/data/case.ts'], bundle: true, format: 'esm', outfile: join(dir, 'case.mjs'), logLevel: 'silent' });
const CS = await import(pathToFileURL(join(dir, 'case.mjs')).href);
const hassanVoice = CHARACTERS.find((c) => c.id === 'hassan').voice;
CS.TAPE_SCRIPT.forEach((l, i) => say(`tape-${i}`, l.who === 'V.' ? CS.TAPE_VOICE_V : hassanVoice, l.who === 'V.' ? 'V. (on the tape)' : 'Dr. Hassan (on the tape)', l.text));
for (const g of ['girl', 'boy']) {
  const v = S.PLAYER_VOICE[g], who = `The explorer (${g}, ${S.PLAYER_NAME[g]})`;
  for (const [k, t] of Object.entries(S.PLAYER_PHONE)) say(`player-${g}-${k}`, v, who, t);
  for (const m of S.MILESTONES) say(`player-${g}-tell-${m.id}`, v, who, m.tell);
  for (const t of S.THOUGHTS) say(`player-${g}-thought-${t.id}`, v, who, t.text);
}
for (const c of S.CONTACTS) if (c.pitch) for (const k of Object.keys(lines)) if (k.startsWith(`c-phone-${c.id}-`)) lines[k].pitch = c.pitch;
for (const k of Object.keys(lines)) for (const g of ['girl', 'boy']) if (k.startsWith(`c-player-${g}-`)) lines[k].pitch = S.PLAYER_PITCH[g];
writeFileSync('scripts/voice/character-lines.json', JSON.stringify(lines, null, 1));
console.log(Object.keys(lines).length, 'lines');
