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
writeFileSync('scripts/voice/character-lines.json', JSON.stringify(lines, null, 1));
console.log(Object.keys(lines).length, 'lines');
