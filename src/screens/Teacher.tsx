import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ADVENTURE, SERIES } from '../data/adventure';
import { ARTIFACTS, ZONES, artifactsInZone, type ZoneId } from '../data/artifacts';
import { ONLINE } from '../online/config';
import { sb } from '../online/supabase';
import { PICS, type PicId } from '../online/student';

const PLACES: ZoneId[] = ['treehouse', 'egypt', 'nile', 'camp', 'whales', 'river', 'pyramid', 'tomb'];
const SUBJECTS = ['Math', 'Science', 'History', 'Detective'] as const;
const SHORT: Record<ZoneId, string> = { treehouse: 'Club', egypt: 'Mkt', nile: 'Mus', camp: 'Camp', whales: 'Whale', river: 'River', pyramid: 'Pyr', tomb: 'Tomb' };
const pic = (id: string) => PICS.find((p) => p.id === id);
const placeName = (z?: string | null) => (z && z in ZONES ? ZONES[z as ZoneId].name : z ?? '');

interface ClassRow { id: string; name: string; code: string; created_at: string }
interface Report {
  id: string; display_name: string; avatar: string; state: Record<string, string> | null;
  last_active: string | null; last_zone: string | null; minutes: number; minutes_by_zone: Record<string, number>;
  subjects: Record<string, { right: number; wrong: number; first_try: number; questions: number }>;
  hints_by_zone: Record<string, number>;
  struggling: { item: string; zone: string; subject: string; wrong: number; text: string | null }[];
  stuck_minutes: number;
}
interface Card { name: string; code: string; pics: PicId[] }

/** Teacher pages: sign in, classes, student logins and the classroom dashboard. Opened with #teacher. */
export default function Teacher() {
  const [session, setSession] = useState<Session | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const c = sb(); if (!c) { setReady(true); return; }
    void c.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = c.auth.onAuthStateChange((ev, s) => { setSession(s); if (ev === 'PASSWORD_RECOVERY') setRecovering(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="min-h-screen overflow-y-auto bg-[#f4ead4] text-stone-900" style={{ position: 'fixed', inset: 0 }}>
      <header className="flex flex-wrap items-center justify-between gap-3 bg-stone-900 px-6 py-3 text-amber-100">
        <div>
          <div className="font-title text-xl font-black text-amber-300">{SERIES} · Teachers</div>
          <div className="text-sm text-amber-100/70">{ADVENTURE.title}</div>
        </div>
        <div className="flex items-center gap-3">
          <a href="#" className="rounded-full bg-amber-700 px-4 py-2 text-sm font-bold text-white hover:bg-amber-600">◀ Back to the game</a>
          {session && <button onClick={() => void sb()!.auth.signOut()} className="rounded-full bg-stone-700 px-4 py-2 text-sm font-bold hover:bg-stone-600">Sign out</button>}
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        {!ONLINE ? <NotSetUp /> : !ready ? <p>Loading…</p> : recovering && session ? <NewPassword onDone={() => setRecovering(false)} /> : session ? <Classes /> : <SignIn />}
      </main>
    </div>
  );
}

function NotSetUp() {
  return (
    <Box title="Classrooms aren't switched on yet">
      <p>Student accounts and the classroom dashboard need the game's online database. Whoever runs this site needs to follow the setup steps in <code>supabase/README.md</code>.</p>
      <p className="mt-2">Until then, students can still play: their progress stays on their own device.</p>
    </Box>
  );
}

function Box({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="mb-6 rounded-2xl border-2 border-amber-800/30 bg-white/80 p-5 shadow">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl font-black text-amber-900">{title}</h2>{right}</div>
      {children}
    </section>
  );
}

const input = 'w-full rounded-xl border-2 border-amber-800/40 bg-white px-3 py-2 text-lg';
const btn = 'rounded-full bg-amber-700 px-5 py-2 font-bold text-white hover:bg-amber-600 disabled:opacity-40';

// ---------------- sign in / create account ----------------
function SignIn() {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in');
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ text: string; good?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const back = `${location.origin}${location.pathname}#teacher`;
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    const a = sb()!.auth;
    if (mode === 'in') { const { error } = await a.signInWithPassword({ email, password: pw }); if (error) setMsg({ text: error.message }); }
    else if (mode === 'up') {
      const { data, error } = await a.signUp({ email, password: pw, options: { emailRedirectTo: back } });
      if (error) setMsg({ text: error.message });
      else if (!data.session) setMsg({ text: 'Almost done! Check your email and click the link to confirm your account, then sign in here.', good: true });
    } else {
      const { error } = await a.resetPasswordForEmail(email, { redirectTo: back });
      setMsg(error ? { text: error.message } : { text: 'If that email has an account, a link to choose a new password is on its way.', good: true });
    }
    setBusy(false);
  };
  return (
    <div className="mx-auto max-w-md">
      <Box title={mode === 'in' ? 'Teacher sign in' : mode === 'up' ? 'Create a teacher account' : 'Forgot your password?'}>
        <form onSubmit={go} className="space-y-3">
          <input className={input} type="email" required autoComplete="email" placeholder="School email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode !== 'forgot' && <input className={input} type="password" required minLength={8} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} placeholder="Password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} />}
          <button disabled={busy} className={`${btn} w-full py-3 text-lg`}>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
        </form>
        {msg && <p className={`mt-3 rounded-xl p-3 font-bold ${msg.good ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-800'}`}>{msg.text}</p>}
        <div className="mt-4 flex justify-between text-sm font-bold text-amber-900">
          {mode === 'in' ? <button onClick={() => setMode('up')} className="underline">New here? Create an account</button> : <button onClick={() => setMode('in')} className="underline">Back to sign in</button>}
          {mode === 'in' && <button onClick={() => setMode('forgot')} className="underline">Forgot password?</button>}
        </div>
      </Box>
      <p className="text-sm text-stone-600">Students never need an email: you create their logins inside your class, and they sign in with your class code and 3 secret pictures.</p>
    </div>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState(''); const [msg, setMsg] = useState('');
  return (
    <div className="mx-auto max-w-md"><Box title="Choose a new password">
      <form onSubmit={async (e) => { e.preventDefault(); const { error } = await sb()!.auth.updateUser({ password: pw }); if (error) setMsg(error.message); else onDone(); }} className="space-y-3">
        <input className={input} type="password" minLength={8} required autoComplete="new-password" placeholder="New password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className={`${btn} w-full`}>Save password</button>
      </form>{msg && <p className="mt-3 font-bold text-red-800">{msg}</p>}
    </Box></div>
  );
}

// ---------------- classes ----------------
function Classes() {
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [open, setOpen] = useState<string | null>(() => localStorage.getItem('te-teacher-class'));
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await sb()!.from('classes').select('id, name, code, created_at').order('created_at');
    if (error) setErr(error.message); else setClasses(data as ClassRow[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (open) localStorage.setItem('te-teacher-class', open); }, [open]);
  const cls = classes?.find((c) => c.id === open) ?? (classes?.length === 1 ? classes[0] : undefined);

  if (cls) return <ClassView cls={cls} all={classes!} onPick={setOpen} onDeleted={() => { setOpen(null); localStorage.removeItem('te-teacher-class'); void load(); }} onCreated={(id) => { void load(); setOpen(id); }} />;
  return (
    <>
      <Box title="Your classes">
        {err && <p className="mb-3 font-bold text-red-800">{err}</p>}
        {!classes ? <p>Loading…</p> : !classes.length ? <p className="mb-2">You don't have a class yet. Create one to get a class code for your students.</p> : (
          <div className="grid gap-3 sm:grid-cols-2">
            {classes.map((c) => (
              <button key={c.id} onClick={() => setOpen(c.id)} className="rounded-2xl border-2 border-amber-800/30 bg-amber-50 p-4 text-left hover:bg-amber-100">
                <div className="text-xl font-black">{c.name}</div><div className="font-mono text-lg tracking-widest text-amber-900">Code: {c.code}</div>
              </button>
            ))}
          </div>
        )}
      </Box>
      <NewClass name={name} setName={setName} onCreated={(id) => { setName(''); void load(); setOpen(id); }} />
    </>
  );
}

function NewClass({ name, setName, onCreated }: { name: string; setName: (s: string) => void; onCreated: (id: string) => void }) {
  const [err, setErr] = useState('');
  return (
    <Box title="Create a class">
      <form className="flex gap-3" onSubmit={async (e) => {
        e.preventDefault();
        const { data, error } = await sb()!.rpc('create_class', { p_name: name });
        if (error) setErr(error.message); else onCreated((data as ClassRow).id);
      }}>
        <input className={input} required maxLength={60} placeholder="e.g. Room 12, 4th grade" value={name} onChange={(e) => setName(e.target.value)} />
        <button className={btn}>Create</button>
      </form>
      {err && <p className="mt-2 font-bold text-red-800">{err}</p>}
    </Box>
  );
}

/** 3 different pictures, so they're easy to remember. */
function randomPics(): PicId[] { return [...PICS].sort(() => Math.random() - 0.5).slice(0, 3).map((p) => p.id); }

function ClassView({ cls, all, onPick, onDeleted, onCreated }: { cls: ClassRow; all: ClassRow[]; onPick: (id: string) => void; onDeleted: () => void; onCreated: (id: string) => void }) {
  const [report, setReport] = useState<Report[] | null>(null);
  const [err, setErr] = useState('');
  const [names, setNames] = useState('');
  const [cards, setCards] = useState<Card[]>([]);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await sb()!.rpc('class_report', { p_class: cls.id });
    if (error) setErr(error.message); else { setErr(''); setReport(data as Report[]); }
  }, [cls.id]);
  useEffect(() => { setReport(null); void load(); const t = window.setInterval(() => void load(), 60_000); return () => window.clearInterval(t); }, [load]);

  const addStudents = async () => {
    const list = [...new Set(names.split(/[\n,]/).map((n) => n.trim()).filter(Boolean))];
    if (!list.length) return;
    setBusy(true); setErr('');
    const made: Card[] = [];
    for (const n of list) {
      const pics = randomPics();
      const { error } = await sb()!.rpc('add_student', { p_class: cls.id, p_name: n, p_pics: pics.join(','), p_avatar: PICS[Math.floor(Math.random() * PICS.length)].id });
      if (error) { setErr(`${n}: ${error.message.includes('duplicate') ? 'that name is already in this class' : error.message}`); continue; }
      made.push({ name: n, code: cls.code, pics });
    }
    setCards(made); setNames(''); setBusy(false); void load();
    setTimeout(() => document.getElementById('login-cards')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };
  const newPictures = async (s: Report) => {
    if (!confirm(`Give ${s.display_name} new secret pictures? Their old ones will stop working.`)) return;
    const pics = randomPics();
    const { error } = await sb()!.rpc('set_student_pictures', { p_student: s.id, p_pics: pics.join(',') });
    if (error) setErr(error.message); else { setCards([{ name: s.display_name, code: cls.code, pics }]); setTimeout(() => document.getElementById('login-cards')?.scrollIntoView({ behavior: 'smooth' }), 50); }
  };
  const remove = async (s: Report) => {
    if (!confirm(`Remove ${s.display_name} and all of their progress? This can't be undone.`)) return;
    const { error } = await sb()!.from('students').delete().eq('id', s.id);
    if (error) setErr(error.message); else { setDetail(null); void load(); }
  };
  const deleteClass = async () => {
    if (!confirm(`Delete the class "${cls.name}", all its students and all their progress? This can't be undone.`)) return;
    const { error } = await sb()!.from('classes').delete().eq('id', cls.id);
    if (error) setErr(error.message); else onDeleted();
  };

  const rows = useMemo(() => (report ?? []).map((r) => ({ r, help: needsHelp(r) })), [report]);
  const helpCount = rows.filter((x) => x.help.length).length;
  const det = rows.find((x) => x.r.id === detail);

  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        {all.length > 1 && (
          <select className="rounded-xl border-2 border-amber-800/40 bg-white px-3 py-2 font-bold" value={cls.id} onChange={(e) => onPick(e.target.value)}>
            {all.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <button className="font-bold text-amber-900 underline" onClick={() => setShowNew(!showNew)}>+ New class</button>
        {showNew && (
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const { data, error } = await sb()!.rpc('create_class', { p_name: newName }); if (error) setErr(error.message); else { setShowNew(false); setNewName(''); onCreated((data as ClassRow).id); } }}>
            <input className="rounded-xl border-2 border-amber-800/40 px-3 py-1" required placeholder="Class name" value={newName} onChange={(e) => setNewName(e.target.value)} /><button className={btn}>Create</button>
          </form>
        )}
      </div>

      {cards.length > 0 && (
        <section id="login-cards" className="mb-6 rounded-2xl border-4 border-green-700 bg-white p-5 print:border-0 print:p-0">
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-black text-green-900">Login cards</h2>
            <div className="flex gap-2"><button className={btn} onClick={() => window.print()}>🖨 Print cards</button><button className="font-bold underline" onClick={() => setCards([])}>Done</button></div>
          </div>
          <p className="no-print mb-3 font-bold text-red-800">Print or write these down now: for safety, the secret pictures are never shown again. (You can always give a student new pictures.)</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 print:grid-cols-3">
            {cards.map((c) => (
              <div key={c.name} className="break-inside-avoid rounded-2xl border-2 border-dashed border-stone-500 p-4 text-center">
                <div className="font-title text-sm font-black text-amber-800">{SERIES}</div>
                <div className="my-1 text-2xl font-black">{c.name}</div>
                <div className="text-sm">Class code</div><div className="font-mono text-2xl font-black tracking-widest">{c.code}</div>
                <div className="mt-2 text-sm">My secret pictures, in order:</div>
                <div className="flex justify-center gap-2 text-4xl">{c.pics.map((p, i) => <div key={i} className="flex flex-col items-center"><span>{pic(p)?.emoji}</span><span className="text-xs font-bold">{i + 1}. {pic(p)?.label}</span></div>)}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="no-print">
        <Box title={cls.name} right={<div className="rounded-2xl bg-stone-900 px-5 py-2 text-center text-amber-200"><div className="text-xs font-bold uppercase tracking-widest">Class code</div><div className="font-mono text-3xl font-black tracking-[0.3em]">{cls.code}</div></div>}>
          <p className="text-stone-700">Students sign in on the title screen: tap <b>PLAY</b>, type this class code, tap their name, then tap their 3 secret pictures.</p>
          {err && <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-800">{err}</p>}
        </Box>

        <Box title={`Students (${report?.length ?? 0})`} right={<div className="flex items-center gap-3">{helpCount > 0 && <span className="rounded-full bg-red-600 px-3 py-1 text-sm font-black text-white">⚠ {helpCount} may need help</span>}<button className="text-sm font-bold text-amber-900 underline" onClick={() => void load()}>Refresh</button></div>}>
          {!report ? <p>Loading…</p> : !report.length ? <p>No students yet. Add them below.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] border-collapse text-left">
                <thead><tr className="border-b-2 border-amber-800/30 text-sm uppercase tracking-wide text-stone-600">
                  <th className="py-2 pr-3">Student</th><th className="pr-3">Progress by place</th><th className="pr-3">Right on 1st try</th><th className="pr-3">Time</th><th className="pr-3">Last played</th><th>Needs help?</th>
                </tr></thead>
                <tbody>
                  {rows.map(({ r, help }) => {
                    const found = discovered(r);
                    return (
                      <tr key={r.id} onClick={() => setDetail(r.id)} className={`cursor-pointer border-b border-amber-800/10 align-top hover:bg-amber-50 ${detail === r.id ? 'bg-amber-100' : ''}`}>
                        <td className="py-3 pr-3 font-bold"><span className="mr-2 text-2xl">{pic(r.avatar)?.emoji}</span>{r.display_name}<div className="text-xs font-normal text-stone-600">{found.length}/{ARTIFACTS.length} treasures{solved(r) ? ' · 🕵️ mystery solved' : ''}</div></td>
                        <td className="pr-3"><PlaceBars found={found} /></td>
                        <td className="pr-3"><SubjectChips r={r} /></td>
                        <td className="pr-3 whitespace-nowrap">{fmtMin(r.minutes)}</td>
                        <td className="pr-3 whitespace-nowrap text-sm">{r.last_active ? ago(r.last_active) : 'never'}{r.last_zone && <div className="text-xs text-stone-600">{placeName(r.last_zone)}</div>}</td>
                        <td>{help.length ? <ul className="space-y-1 text-sm font-bold text-red-800">{help.slice(0, 2).map((h, i) => <li key={i}>⚠ {h}</li>)}{help.length > 2 && <li className="text-xs">+{help.length - 2} more</li>}</ul> : <span className="text-sm font-bold text-green-800">✓ On track</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Box>

        {det && <StudentDetail r={det.r} help={det.help} onClose={() => setDetail(null)} onPictures={() => void newPictures(det.r)} onRemove={() => void remove(det.r)} />}

        <Box title="Add students">
          <p className="mb-2 text-stone-700">Type first names or nicknames, one per line (no last names or other personal details needed). Each student gets 3 random secret pictures.</p>
          <textarea className={`${input} h-32`} placeholder={'Ava\nLeo\nZara'} value={names} onChange={(e) => setNames(e.target.value)} />
          <button disabled={busy || !names.trim()} onClick={() => void addStudents()} className={`${btn} mt-3`}>{busy ? 'Adding…' : 'Add students'}</button>
        </Box>
      </div>

      <div className="no-print text-right"><button className="text-sm font-bold text-red-800 underline" onClick={() => void deleteClass()}>Delete this class</button></div>
    </>
  );
}

function StudentDetail({ r, help, onClose, onPictures, onRemove }: { r: Report; help: string[]; onClose: () => void; onPictures: () => void; onRemove: () => void }) {
  const found = discovered(r);
  return (
    <Box title={`${pic(r.avatar)?.emoji ?? ''} ${r.display_name}`} right={<button onClick={onClose} className="font-bold underline">Close</button>}>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <h3 className="mb-2 font-black">Where they may need help</h3>
          {help.length ? <ul className="list-disc space-y-1 pl-5 font-bold text-red-800">{help.map((h, i) => <li key={i}>{h}</li>)}</ul> : <p className="font-bold text-green-800">✓ No warning signs right now.</p>}
          {r.struggling.length > 0 && (
            <>
              <h3 className="mb-1 mt-4 font-black">Questions they keep missing</h3>
              <ul className="space-y-2">{r.struggling.map((q) => <li key={q.item} className="rounded-xl bg-red-50 p-2 text-sm"><b>{q.subject}</b> · {placeName(q.zone)} · missed {q.wrong}×<div>{q.text ?? q.item}</div></li>)}</ul>
            </>
          )}
          <h3 className="mb-2 mt-4 font-black">Subjects</h3>
          <table className="w-full text-sm"><thead><tr className="text-left text-stone-600"><th>Subject</th><th>Questions solved</th><th>Right 1st try</th><th>Wrong answers</th></tr></thead><tbody>
            {SUBJECTS.map((s) => { const v = r.subjects[s]; if (!v) return null; const att = v.right + v.wrong; return <tr key={s}><td className="font-bold">{s}</td><td>{v.questions}</td><td>{v.right ? `${Math.round((100 * v.first_try) / v.right)}%` : '–'}</td><td>{v.wrong} of {att}</td></tr>; })}
          </tbody></table>
        </div>
        <div>
          <h3 className="mb-2 font-black">Places</h3>
          <table className="w-full text-sm"><thead><tr className="text-left text-stone-600"><th>Place</th><th>Treasures</th><th>Time</th><th>Hints used</th></tr></thead><tbody>
            {PLACES.map((z) => { const all = artifactsInZone(z); return <tr key={z}><td className="font-bold">{ZONES[z].name}</td><td>{all.filter((a) => found.includes(a.id)).length}/{all.length}</td><td>{fmtMin(r.minutes_by_zone[z] ?? 0)}</td><td>{r.hints_by_zone[z] ?? 0}</td></tr>; })}
          </tbody></table>
          <p className="mt-3 text-sm">Total time played: <b>{fmtMin(r.minutes)}</b> · Mystery: <b>{solved(r) ? 'solved' : 'not solved yet'}</b></p>
          <div className="mt-4 flex gap-3"><button onClick={onPictures} className={btn}>New secret pictures</button><button onClick={onRemove} className="rounded-full bg-red-700 px-5 py-2 font-bold text-white">Remove student</button></div>
        </div>
      </div>
    </Box>
  );
}

function PlaceBars({ found }: { found: string[] }) {
  return (
    <div className="flex gap-1">
      {PLACES.map((z) => {
        const all = artifactsInZone(z), got = all.filter((a) => found.includes(a.id)).length, f = all.length ? got / all.length : 0;
        return (
          <div key={z} title={`${ZONES[z].name}: ${got}/${all.length}`} className="flex w-7 flex-col items-center">
            <div className="relative h-8 w-5 overflow-hidden rounded bg-amber-900/15"><div className={`absolute bottom-0 w-full ${f === 1 ? 'bg-green-600' : 'bg-amber-500'}`} style={{ height: `${f * 100}%` }} /></div>
            <div className="mt-0.5 text-[9px] font-bold leading-none text-stone-500">{SHORT[z]}</div>
          </div>
        );
      })}
    </div>
  );
}
function SubjectChips({ r }: { r: Report }) {
  return (
    <div className="flex flex-wrap gap-1 text-xs font-bold">
      {SUBJECTS.map((s) => {
        const v = r.subjects[s]; if (!v || !(v.right + v.wrong)) return null;
        const p = v.right ? Math.round((100 * v.first_try) / v.right) : 0;
        return <span key={s} title={v.right ? `${s}: ${v.first_try} of ${v.right} solved on the first try` : `${s}: not solved yet (${v.wrong} wrong answers)`} className={`rounded-full px-2 py-0.5 ${p >= 75 ? 'bg-green-200 text-green-900' : p >= 50 ? 'bg-amber-200 text-amber-900' : 'bg-red-200 text-red-900'}`}>{s} {p}%</span>;
      })}
    </div>
  );
}

// ---------------- the rules for "needs help" ----------------
function needsHelp(r: Report): string[] {
  const out: string[] = [];
  for (const q of r.struggling) out.push(`Missed a ${q.subject?.toLowerCase() ?? ''} question ${q.wrong} times in ${placeName(q.zone)}`);
  for (const s of SUBJECTS) {
    const v = r.subjects[s]; if (!v) continue;
    const n = v.right + v.wrong;
    if (n >= 6 && v.right / n < 0.6) out.push(`Finding ${s} hard: ${Math.round((100 * v.right) / n)}% of answers right`);
  }
  for (const [z, n] of Object.entries(r.hints_by_zone)) if (n >= 4) out.push(`Asked for ${n} hints in ${placeName(z)}`);
  if (r.stuck_minutes >= 15 && r.last_active && Date.now() - +new Date(r.last_active) < 2 * 3600_000) out.push(`Stuck for ${r.stuck_minutes} min in ${placeName(r.last_zone)} without finding anything new`);
  return out;
}

function discovered(r: Report): string[] { try { return JSON.parse(r.state?.['time-explorers-progress-v1'] ?? '[]') as string[]; } catch { return []; } }
function solved(r: Report) { try { const f = JSON.parse(r.state?.['time-explorers-flags'] ?? '[]') as string[]; return f.includes('case-solved'); } catch { return false; } }
function fmtMin(m: number) { return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; }
function ago(t: string) {
  const s = (Date.now() - +new Date(t)) / 1000;
  if (s < 120) return 'just now'; if (s < 3600) return `${Math.round(s / 60)} min ago`; if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
}
