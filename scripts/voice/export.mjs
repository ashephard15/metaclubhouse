// Writes every line the narrator needs to scripts/voice/lines.json.
// Run: node scripts/voice/export.mjs   (then: python3 scripts/voice/generate.py)
import { build } from 'esbuild';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'voice-'));
const out = join(dir, 'artifacts.mjs');
await build({ entryPoints: ['src/data/artifacts.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const { ARTIFACTS, INFO_POINTS, ZONES } = await import(pathToFileURL(out).href);

const letters = ['A', 'B', 'C'];
const lines = {};
for (const a of ARTIFACTS) {
  const q = a.quiz;
  const opts = q.options.map((o, i) => `${letters[i]}: ${o}.`).join(' ');
  lines[`artifact-${a.id}`] = `${a.name}! ${a.fieldNote} Okay, explorer, here's your question! ${q.question} ${opts} Which one do you think it is?`;
}
for (const p of INFO_POINTS) {
  if (p.kind === 'jar') continue;
  lines[`info-${p.id}`] = `${p.title} ${p.body}`;
}
const order = ['egypt', 'nile', 'camp', 'whales', 'river', 'pyramid', 'tomb'];
for (const z of order) {
  const place = z === 'tomb' ? `the Great Pyramid, then go through the glowing portal into the Pharaoh's Tomb` : ZONES[z].name;
  if (z === 'whales') { lines['mission-whales'] = "Here's your mission, Time Explorer! Step into the Time Portal to travel to the Valley of the Whales. Meet Doctor Nour, explore the excavation and the fossil cliff, and find out how whales once had legs! When you're done, head back through the portal to come home to the Clubhouse."; continue; }
  lines[`mission-${z}`] = `Here's your mission, Time Explorer! Step into the Time Portal to travel to ${place}. Find the glowing artifacts waiting there, and answer each question to fill your backpack. When you're done, head back through the portal to come home to the Clubhouse. You can do it!`;
}
const mout = join(dir, 'mystery.mjs');
await build({ entryPoints: ['src/data/mystery.ts'], bundle: true, format: 'esm', outfile: mout, logLevel: 'silent' });
const { MYSTERY } = await import(pathToFileURL(mout).href);
const { NAME_REVEAL } = await import(pathToFileURL(mout).href);
for (const m of MYSTERY) {
  lines[`tomb-${m.id}`] = `${m.title}. ${m.intro}${m.questions[0] ? ' ' + m.questions[0].text : ''}`;
  // every later question (with the praise for the one before), each "try again", and the finish
  m.questions.forEach((q, i) => {
    if (i > 0) lines[`tomb-${m.id}-q${i}`] = `${m.questions[i - 1].right} ${q.text}`;
    lines[`tomb-${m.id}-wrong${i}`] = q.wrong;
  });
  const last = m.questions[m.questions.length - 1];
  if (last) lines[`tomb-${m.id}-done`] = last.right + (m.rewards.length ? ' A treasure was added to your backpack.' : '');
}
lines['tomb-reveal'] = NAME_REVEAL + ' Mission complete! Six treasures were added to your backpack.';
lines['tomb-cartouche-wrong'] = 'The lid does not move. Try a different order. Hint: ask Meritamun which part of a royal name comes first.';
lines['mission-done'] = `Wow, you did it! Every mission is complete. You are a Master Time Explorer! I am so proud of you!`;
const correct = [
  "That's right! Amazing job! It's going in your backpack!",
  'Yes! You got it! Super smart, explorer!',
  'Correct! Fantastic work! Keep it up!',
  "Woo-hoo, that's exactly right! You're a natural!",
];
const wrong = [
  "Ooh, not quite! That's okay, give it another try!",
  "Hmm, that's not the one. You've got this, try again!",
  "Good guess, but not this time! Let's try another answer!",
];
correct.forEach((t, i) => (lines[`correct-${i + 1}`] = t));
wrong.forEach((t, i) => (lines[`wrong-${i + 1}`] = t));
const vout = join(dir, 'views.mjs');
await build({ stdin: { contents: "export { ZONE_VIEWS } from './src/data/views.ts'; export { sayKey } from './src/data/sayKey.ts';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', outfile: vout, logLevel: 'silent' });
const { ZONE_VIEWS, sayKey } = await import(pathToFileURL(vout).href);
for (const z of Object.values(ZONE_VIEWS)) for (const v of Object.values(z.views)) for (const s of v.spots) {
  if (!s.action.startsWith('say:')) continue;
  const [t, b] = s.action.slice(4).split('|');
  lines[sayKey(t, b)] = `${t}. ${b}`;
}
const hout = join(dir, 'hunt.mjs');
await build({ entryPoints: ['src/data/hunt.ts'], bundle: true, format: 'esm', outfile: hout, logLevel: 'silent' });
Object.assign(lines, (await import(pathToFileURL(hout).href)).HUNT_LINES);
lines['hint-lantern-use'] = "It's too dark in here! Open your backpack and take out the Oil Lantern.";
lines['hint-lantern-find'] = "It's too dark in here! Go back to the Clubhouse and find the Oil Lantern.";
lines['already'] = "You already found this one! Great memory, explorer!";
// Expedition key -> Dr. Selim's trunk at the dig camp -> the Valley of the Whales
lines['exp-celebrate'] = "You solved the Mystery of the Missing Expedition Key! The golden key and your three badges are in your backpack. The key opens Doctor Selim's locked expedition trunk at the Desert Dig Camp, in the finds tent. Travel there from the mission jar to see what is inside!";
lines['mission-locked-whales'] = "Not yet! The Valley of the Whales is far out in the desert, and the team there must know you are coming. Open Doctor Selim's expedition trunk in the Desert Dig Camp's finds tent and call them on his field radio.";
lines['trunk-need-key'] = "Doctor Selim's padlock has an ammonite spiral on it, just like the golden Expedition Key! Open your backpack and take out the key to hold it in your hand, then click the padlock.";
lines['trunk-locked'] = 'A heavy steel trunk stamped: Property of Doctor Selim, Nile Museum. It is locked tight. Doctor Hassan might know who has the key.';
lines['trunk-open'] = "Inside Doctor Selim's trunk: a canteen, a field radio, a book about whales, a letter from Doctor Nour and his expedition map. A red X marks Wadi Al-Hitan, the Valley of the Whales, where skeletons of early whales with little back legs lie in the desert sand. The team is setting up camp there now. Read Doctor Nour's letter, then use the field radio to call the team!";
writeFileSync('scripts/voice/lines.json', JSON.stringify(lines, null, 2));
console.log(Object.keys(lines).length, 'lines');
