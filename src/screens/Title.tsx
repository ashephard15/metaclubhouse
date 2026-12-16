import { useEffect, useState } from 'react';
import { ADVENTURE, SERIES } from '../data/adventure';
import { ARTIFACTS, ZONES, artifactsInZone, type ZoneId } from '../data/artifacts';
import { ONLINE } from '../online/config';
import { PICS, classRoster, currentStudent, studentLogin, studentLogout, type PicId } from '../online/student';
import { getSettings, setSettings } from '../settings';

const BASE = import.meta.env.BASE_URL;
const IW = 1672, IH = 941;
type Modal = null | 'settings' | 'help' | 'signin' | 'progress';

/** A round painted button on the title picture (centre and radius in the picture's pixels). */
function Spot({ x, y, r, label, onClick }: { x: number; y: number; r: number; label: string; onClick: () => void }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className="title-spot absolute rounded-full"
      style={{ left: `${((x - r) / IW) * 100}%`, top: `${((y - r) / IH) * 100}%`, width: `${((2 * r) / IW) * 100}%`, height: `${((2 * r) / IH) * 100}%` }} />
  );
}

function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className={`parchment relative max-h-[92vh] w-full overflow-y-auto rounded-3xl border-4 border-amber-700 p-6 text-stone-900 shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 h-11 w-11 rounded-full bg-red-700 text-2xl font-bold text-white shadow hover:bg-red-600">×</button>
        <h2 className="mb-4 pr-12 font-title text-3xl font-black text-amber-900">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export default function Title({ onPlay }: { onPlay: () => void }) {
  const [modal, setModal] = useState<Modal>(null);
  const [settings, setLocal] = useState(getSettings());
  const [student, setStudent] = useState(currentStudent());
  const set = (p: Partial<typeof settings>) => setLocal(setSettings(p));

  const play = () => {
    if (ONLINE && !student) { setModal('signin'); return; }
    onPlay();
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-stone-950">
      <img src={`${BASE}assets/title/title.webp`} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: `min(100vw, ${(100 * IW) / IH}vh)`, aspectRatio: `${IW} / ${IH}` }}>
        <img src={`${BASE}assets/title/title.webp`} alt={`${SERIES}: ${ADVENTURE.title}`} className="absolute inset-0 h-full w-full select-none" draggable={false} />
        <Spot x={82} y={868} r={40} label="Settings" onClick={() => setModal('settings')} />
        <Spot x={178} y={868} r={40} label={settings.muted ? 'Sound off (tap to turn on)' : 'Sound on (tap to mute)'} onClick={() => set({ muted: !settings.muted })} />
        <Spot x={275} y={868} r={40} label="How to play" onClick={() => setModal('help')} />
        <Spot x={1481} y={868} r={40} label="Teachers" onClick={() => { location.hash = '#teacher'; }} />
        <Spot x={1578} y={868} r={40} label="My progress" onClick={() => setModal('progress')} />
        <button aria-label="Play" onClick={play} className="title-spot absolute rounded-[40%]"
          style={{ left: `${(640 / IW) * 100}%`, top: `${(812 / IH) * 100}%`, width: `${(380 / IW) * 100}%`, height: `${(96 / IH) * 100}%` }} />
        {settings.muted && <div className="pointer-events-none absolute text-[2.4vmin] font-black text-red-500" style={{ left: `${(198 / IW) * 100}%`, top: `${(822 / IH) * 100}%` }}>✕</div>}
        {student && (
          <div className="absolute flex items-center gap-2 rounded-full bg-stone-950/75 px-4 py-2 text-sm font-bold text-amber-100 shadow-lg" style={{ left: '1.2%', top: '2%' }}>
            <span className="text-xl">{PICS.find((p) => p.id === student.avatar)?.emoji ?? '🧭'}</span> Signed in as {student.name}
            <button className="ml-2 rounded-full bg-amber-700 px-3 py-1 text-xs hover:bg-amber-600" onClick={async () => { await studentLogout(); setStudent(null); }}>Sign out</button>
          </div>
        )}
      </div>

      {modal === 'settings' && (
        <Sheet title="Settings" onClose={() => setModal(null)}>
          <Slider label="🗣️ Voices" value={settings.voice} onChange={(v) => set({ voice: v })} />
          <Slider label="🔔 Sound effects" value={settings.sfx} onChange={(v) => set({ sfx: v })} />
          <label className="mt-4 flex cursor-pointer items-center gap-3 text-lg font-bold">
            <input type="checkbox" className="h-6 w-6 accent-amber-700" checked={settings.muted} onChange={(e) => set({ muted: e.target.checked })} /> Mute all sound
          </label>
          {ONLINE && (
            <div className="mt-6 rounded-2xl bg-amber-100/70 p-4">
              {student ? (
                <div className="flex items-center justify-between gap-3"><span className="font-bold">Signed in as {student.name} (class {student.classCode})</span>
                  <button className="rounded-full bg-amber-700 px-4 py-2 font-bold text-white" onClick={async () => { await studentLogout(); setStudent(null); }}>Sign out</button></div>
              ) : (
                <div className="flex items-center justify-between gap-3"><span className="font-bold">Not signed in</span>
                  <button className="rounded-full bg-green-700 px-4 py-2 font-bold text-white" onClick={() => setModal('signin')}>Sign in</button></div>
              )}
            </div>
          )}
        </Sheet>
      )}
      {modal === 'help' && <Walkthrough onClose={() => setModal(null)} />}
      {modal === 'progress' && <MyProgress name={student?.name} onClose={() => setModal(null)} />}
      {modal === 'signin' && (
        <SignIn
          onClose={() => setModal(null)}
          onGuest={() => { setModal(null); onPlay(); }}
          onDone={() => { setStudent(currentStudent()); setModal(null); onPlay(); }}
        />
      )}
    </div>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="mb-3 block">
      <div className="mb-1 flex justify-between text-lg font-bold"><span>{label}</span><span>{Math.round(value * 100)}%</span></div>
      <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(+e.target.value)} className="h-3 w-full accent-amber-700" />
    </label>
  );
}

// ---------------- student sign-in: class code, your name, 3 pictures ----------------
function SignIn({ onClose, onGuest, onDone }: { onClose: () => void; onGuest: () => void; onDone: () => void }) {
  const [code, setCode] = useState(() => localStorage.getItem('te-last-class') ?? '');
  const [roster, setRoster] = useState<{ id: string; display_name: string; avatar: string; class_name: string }[] | null>(null);
  const [who, setWho] = useState<{ id: string; display_name: string; avatar: string } | null>(null);
  const [pics, setPics] = useState<PicId[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const findClass = async () => {
    setBusy(true); setMsg('');
    try {
      const all = await classRoster(code);
      const r = all.filter((s): s is typeof s & { id: string } => !!s.id); // a class with no students answers with one empty row
      if (!all.length) setMsg("We couldn't find that class. Check the code with your teacher.");
      else if (!r.length) setMsg(`${all[0].class_name} doesn't have any students yet. Ask your teacher to add your name.`);
      else { setRoster(r); localStorage.setItem('te-last-class', code.trim().toUpperCase()); }
    } catch { setMsg("Can't reach the internet right now. You can still play without signing in."); }
    setBusy(false);
  };
  const tap = async (p: PicId) => {
    if (busy || !who) return;
    const next = [...pics, p];
    setPics(next);
    if (next.length < 3) return;
    setBusy(true);
    try {
      const r = await studentLogin(code, who.id, next);
      if (r === 'ok') { onDone(); return; }
      setMsg(r === 'locked' ? 'Too many tries. Wait 2 minutes, or ask your teacher for help.' : "Those aren't your pictures. Try again!");
    } catch { setMsg("Can't reach the internet right now."); }
    setPics([]); setBusy(false);
  };

  return (
    <Sheet title={who ? `Hi, ${who.display_name}!` : roster ? `Class: ${roster[0].class_name}` : 'Sign in'} onClose={onClose} wide={!!roster}>
      {!roster && (
        <form onSubmit={(e) => { e.preventDefault(); void findClass(); }}>
          <p className="mb-3 text-lg">Type your <b>class code</b> (your teacher has it):</p>
          <input autoFocus value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            className="w-full rounded-2xl border-4 border-amber-700 bg-white px-4 py-3 text-center font-mono text-4xl tracking-[0.4em]" placeholder="ABC123" />
          <button disabled={code.length < 6 || busy} className="mt-4 w-full rounded-full bg-green-700 py-3 text-2xl font-black text-white disabled:opacity-40">Next ➜</button>
        </form>
      )}
      {roster && !who && (
        <>
          <p className="mb-3 text-lg">Tap your name:</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {roster.map((s) => (
              <button key={s.id} onClick={() => { setWho(s); setMsg(''); }} className="flex items-center gap-3 rounded-2xl border-2 border-amber-700 bg-amber-50 px-4 py-3 text-left text-xl font-bold hover:bg-amber-200">
                <span className="text-3xl">{PICS.find((p) => p.id === s.avatar)?.emoji ?? '🧭'}</span>{s.display_name}
              </button>
            ))}
          </div>
          <button className="mt-4 text-sm font-bold text-amber-900 underline" onClick={() => { setRoster(null); setMsg(''); }}>Different class code</button>
        </>
      )}
      {who && (
        <>
          <p className="mb-3 text-lg">Tap your <b>3 secret pictures</b>, in order:</p>
          <div className="mb-4 flex justify-center gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-dashed border-amber-700 bg-white text-4xl">{pics[i] ? '●' : ''}</div>
            ))}
          </div>
          <div className="mx-auto grid max-w-md grid-cols-3 gap-3">
            {PICS.map((p) => (
              <button key={p.id} disabled={busy} onClick={() => void tap(p.id)} aria-label={p.label}
                className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-amber-700 bg-amber-50 text-5xl hover:bg-amber-200 disabled:opacity-50">
                {p.emoji}<span className="mt-1 text-sm font-bold text-stone-700">{p.label}</span>
              </button>
            ))}
          </div>
          <button className="mt-4 text-sm font-bold text-amber-900 underline" onClick={() => { setWho(null); setPics([]); setMsg(''); }}>That's not me</button>
        </>
      )}
      {msg && <p className="mt-4 rounded-xl bg-red-100 p-3 text-lg font-bold text-red-800">{msg}</p>}
      <div className="mt-6 border-t-2 border-amber-700/30 pt-4 text-center">
        <button className="font-bold text-stone-700 underline" onClick={onGuest}>Play without signing in</button>
        <p className="text-xs text-stone-600">(your progress stays on this device and your teacher won't see it)</p>
      </div>
    </Sheet>
  );
}

// ---------------- how to play: a short walkthrough ----------------
const STEPS: { icon: string; title: string; text: string }[] = [
  { icon: '🌳', title: 'Start in the Clubhouse', text: 'Every adventure begins in the treehouse Clubhouse. Choose who you are: Maya or Sam. Then look around: tap glowing things to pick them up.' },
  { icon: '🏺', title: 'Choose a mission', text: 'Tap the Mission Jar to pick where to go. The sign on the Time Portal shows where it will take you.' },
  { icon: '🌀', title: 'Travel through time', text: 'Step into the Time Portal. Each trip uses 1 energy. Eat an Energy Bar when you get tired!' },
  { icon: '🔎', title: 'Explore and find clues', text: 'Use the arrows to look around. Tap people to talk and ask questions. Sparkles show treasures to collect.' },
  { icon: '❓', title: 'Answer questions', text: 'Solve science, math and history questions to earn treasures. A wrong answer costs a heart, and hearts fill up again at the Clubhouse.' },
  { icon: '📱', title: 'Ask for help', text: 'Stuck? Ask the people you meet for a hint, or call a friend on your phone. Your tablet keeps your clues.' },
  { icon: '🕵️', title: 'Solve the mystery', text: 'Someone is stealing fossils! Find all 6 pieces of evidence, put them on the case board, and catch the thief.' },
  { icon: '🥽', title: 'Controls', text: 'Computer: click to choose, drag to look around. Headset: point and pull the trigger to choose; squeeze the grip to grab a panel and move it.' },
];
function Walkthrough({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') setI((n) => Math.min(STEPS.length - 1, n + 1)); if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1)); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <Sheet title="How to play" onClose={onClose}>
      <div className="flex min-h-[15rem] flex-col items-center text-center">
        <div className="text-7xl">{s.icon}</div>
        <div className="mt-2 text-sm font-bold uppercase tracking-widest text-amber-800">Step {i + 1} of {STEPS.length}</div>
        <h3 className="mt-1 text-2xl font-black">{s.title}</h3>
        <p className="mt-3 text-lg leading-snug">{s.text}</p>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button disabled={i === 0} onClick={() => setI(i - 1)} className="rounded-full bg-amber-700 px-5 py-2 text-lg font-bold text-white disabled:opacity-30">◀ Back</button>
        <div className="flex gap-1.5">{STEPS.map((_, n) => <button key={n} aria-label={`Step ${n + 1}`} onClick={() => setI(n)} className={`h-3 w-3 rounded-full ${n === i ? 'bg-amber-800' : 'bg-amber-800/30'}`} />)}</div>
        {i < STEPS.length - 1
          ? <button onClick={() => setI(i + 1)} className="rounded-full bg-amber-700 px-5 py-2 text-lg font-bold text-white">Next ▶</button>
          : <button onClick={onClose} className="rounded-full bg-green-700 px-5 py-2 text-lg font-bold text-white">Got it!</button>}
      </div>
    </Sheet>
  );
}

// ---------------- my progress (the trophy) ----------------
const PLACES: ZoneId[] = ['treehouse', 'egypt', 'nile', 'camp', 'whales', 'river', 'pyramid', 'tomb'];
function MyProgress({ name, onClose }: { name?: string; onClose: () => void }) {
  let found: string[] = [], flags: string[] = [];
  try { found = JSON.parse(localStorage.getItem('time-explorers-progress-v1') ?? '[]'); flags = JSON.parse(localStorage.getItem('time-explorers-flags') ?? '[]'); } catch { /* none yet */ }
  const badges = ARTIFACTS.filter((a) => a.id.startsWith('badge-') && found.includes(a.id));
  const solved = flags.includes('case-solved') || flags.includes('case-closed');
  return (
    <Sheet title={name ? `${name}'s progress` : 'My progress'} onClose={onClose} wide>
      <div className="mb-4 grid grid-cols-3 gap-3 text-center">
        <Stat big={`${found.length}/${ARTIFACTS.length}`} small="treasures found" />
        <Stat big={`${badges.length}`} small="badges earned" />
        <Stat big={solved ? '✅' : '🔍'} small={solved ? 'mystery solved!' : 'mystery not solved yet'} />
      </div>
      <div className="space-y-2">
        {PLACES.map((z) => {
          const all = artifactsInZone(z), got = all.filter((a) => found.includes(a.id)).length;
          return (
            <div key={z} className="flex items-center gap-3">
              <div className="w-48 shrink-0 font-bold">{ZONES[z].name}</div>
              <div className="h-4 flex-1 overflow-hidden rounded-full bg-amber-900/20"><div className="h-full rounded-full bg-amber-600" style={{ width: `${all.length ? (100 * got) / all.length : 0}%` }} /></div>
              <div className="w-14 text-right font-mono text-sm">{got}/{all.length}</div>
            </div>
          );
        })}
      </div>
      {!name && ONLINE && <p className="mt-4 text-sm text-stone-700">Sign in with your class code so your teacher can see your progress, and so you can keep playing on any device.</p>}
    </Sheet>
  );
}
function Stat({ big, small }: { big: string; small: string }) {
  return <div className="rounded-2xl bg-amber-100/80 p-3"><div className="text-3xl font-black text-amber-900">{big}</div><div className="text-sm font-bold">{small}</div></div>;
}
