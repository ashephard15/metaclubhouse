import { useEffect, useRef, useState } from 'react';
import { startTracking } from './online/tracker';
import { fetchAssignments, savePractice } from './online/student';
import { getSettings, onSettings } from './settings';
import { Home } from 'lucide-react';
import { ADVENTURE, SERIES } from './data/adventure';
import { Backpack, Compass, Gamepad2, MousePointerClick, RotateCcw, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import VRSceneCanvas from './components/VRSceneCanvas';
import type { Engine, GameState } from './game/Engine';
import { ARTIFACTS, TOOL_USE, ZONES, artifactsInZone, type Artifact, type ZoneId } from './data/artifacts';

const TOOLS = ARTIFACTS.filter((a) => a.tool);
const TREASURES = ARTIFACTS.filter((a) => !a.tool);

const BASE = import.meta.env.BASE_URL;

function Thumb({ a }: { a: Artifact }) {
  const sources = [a.inspectImage, `cutouts/${a.cutout}`].filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  if (idx >= sources.length) {
    const c = `#${a.color.toString(16).padStart(6, '0')}`;
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold" style={{ background: c }}>{a.name[0]}</div>
      </div>
    );
  }
  return <img src={`${BASE}assets/${sources[idx]}`} alt={a.name} onError={() => setIdx(idx + 1)} className="h-full w-full object-contain" />;
}

/** The game itself (mounted after PLAY on the title screen). */
export default function Game({ onHome }: { onHome: () => void }) {
  const engineRef = useRef<Engine | null>(null);
  const [maybeState, setState] = useState<GameState | null>(null);
  const zoneRef = useRef('treehouse');
  zoneRef.current = maybeState?.zone ?? 'treehouse';
  const xrRef = useRef(false);
  xrRef.current = !!maybeState?.inXR;
  // minutes played and answers go to the teacher's dashboard (when a student is signed in)
  useEffect(() => startTracking(() => zoneRef.current, () => xrRef.current), []);
  useEffect(() => onSettings((st) => engineRef.current?.applySettings(st)), []);
  // practice missions from the teacher: check now and every minute (a newly sent one appears on the Clubhouse board)
  useEffect(() => {
    let stop = false;
    const check = async () => {
      // first, send any practice progress saved while offline
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (!k.startsWith('te-practice-')) continue;
        try { const v = JSON.parse(localStorage.getItem(k)!); await savePractice(k.slice(12), v.progress, v.done); } catch { /* try later */ }
      }
      const list = await fetchAssignments();
      if (!stop) engineRef.current?.setAssignments(list);
    };
    const first = window.setTimeout(() => void check(), 3000);
    const t = window.setInterval(() => void check(), 60_000);
    return () => { stop = true; window.clearTimeout(first); window.clearInterval(t); };
  }, []);
  const state: GameState = maybeState ?? { zone: 'treehouse', discovered: [], inXR: false, inspecting: null, backpackOpen: false, voiceOn: true, tool: null, hint: null, hearts: 5, energy: 5, energyBars: 3, deben: 0, pouch: {} };
  const [showHelp, setShowHelp] = useState(false);

  const found = state.discovered.length;
  const total = ARTIFACTS.length;
  const complete = found === total;

  return (
    <div className="relative h-full w-full">
      <VRSceneCanvas onReady={(e) => { engineRef.current = e; e.applySettings(getSettings()); if (import.meta.env.DEV) (window as unknown as { engine: Engine }).engine = e; }} onState={setState} />

      {/* HUD stays mounted (it hosts the VR button) but is hidden while in the headset */}
      <div style={{ display: !maybeState || state.inXR ? 'none' : undefined }}>
          {/* Top bar */}
          {/* The Clubhouse hub picture has its own logo, hearts and energy, so the top bar only shows in the other places */}
          <div className={`pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 transition-opacity ${state.inspecting || state.zone === 'treehouse' ? 'invisible opacity-0' : ''}`}>
            <div className="pointer-events-auto rounded-2xl bg-stone-950/75 px-5 py-3 shadow-xl backdrop-blur">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400">
                <Compass size={14} /> {SERIES}
              </div>
              <div className="text-xs font-semibold text-amber-200/80">{ADVENTURE.title}</div>
              <div className="text-xl font-bold">{ZONES[state.zone].name}</div>
              <div className="text-sm text-amber-100/70">{ZONES[state.zone].subtitle}</div>
              <div className="mt-2 flex items-center gap-3 text-sm">
                <span className="tracking-tight">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={i < state.hearts ? 'text-pink-500' : 'text-stone-600'}>♥</span>)}</span>
                <span className="flex items-center gap-1 text-amber-300">⚡<span className="inline-block h-2 w-20 overflow-hidden rounded-full bg-stone-700"><span className="block h-full bg-green-500" style={{ width: `${state.energy * 20}%` }} /></span></span>
                <span>🍬×{state.energyBars}</span>
                <span title="Deben: earn them by helping people, spend them at the market" className="font-bold text-amber-300">🪙 {state.deben} deben</span>
                {(state.pouch.necklace ?? 0) > 0 && <span title="A gift for a friend">📿×{state.pouch.necklace}</span>}
              </div>
            </div>

            <div className="pointer-events-auto hidden rounded-2xl bg-stone-950/75 px-5 py-3 text-right shadow-xl backdrop-blur">
              <div className="flex items-center justify-end gap-2 text-sm font-semibold text-amber-300">
                <Trophy size={16} /> {found} / {total} artifacts
              </div>
              <div className="mt-2 h-2 w-48 overflow-hidden rounded-full bg-stone-700">
                <div className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all" style={{ width: `${(found / total) * 100}%` }} />
              </div>
              <div className="mt-2 flex justify-end gap-1">
                {(Object.keys(ZONES) as ZoneId[]).map((z) => {
                  const n = artifactsInZone(z).filter((a) => state.discovered.includes(a.id)).length;
                  return (
                    <span
                      key={z}
                      className={`rounded-lg px-2 py-1 text-xs font-semibold ${z === state.zone ? 'bg-amber-600 text-white' : 'bg-stone-800 text-amber-100'}`}
                    >
                      {ZONES[z].name.split(' ').slice(0, 2).join(' ')} · {n}/{artifactsInZone(z).length}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {state.hint && !state.inspecting && !state.backpackOpen && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="pointer-events-auto flex max-w-2xl animate-pulse-slow flex-col items-center gap-4 rounded-3xl border-4 border-amber-400 bg-stone-950/90 px-10 py-8 text-center shadow-[0_0_60px_rgba(255,190,80,0.55)]">
                <div className="text-7xl">🏮</div>
                <div className="text-3xl font-extrabold leading-snug text-amber-200 sm:text-4xl">{state.hint}</div>
                {state.discovered.includes('oil-lantern') && (
                  <button className="rounded-full bg-amber-500 px-8 py-3 text-2xl font-extrabold text-stone-950 shadow-lg hover:bg-amber-300" onClick={() => engineRef.current?.useTool('lantern')}>
                    🏮 Light the Oil Lantern
                  </button>
                )}
              </div>
            </div>
          )}
          {state.tool && (
            <div className="absolute bottom-24 left-4 rounded-2xl bg-emerald-800/90 px-4 py-2 text-sm font-semibold shadow-xl">
              In hand: {TOOLS.find((a) => a.tool === state.tool)?.name}
              <button className="ml-3 rounded-full bg-stone-900/70 px-2 py-0.5 text-xs" onClick={() => engineRef.current?.useTool(state.tool!)}>Put away</button>
            </div>
          )}

          {complete && (
            <div className="pointer-events-none absolute inset-x-0 top-28 flex justify-center">
              <div className="rounded-2xl bg-emerald-700/90 px-6 py-3 text-lg font-bold shadow-xl">
                🎉 Master Time Explorer! You collected every artifact.
              </div>
            </div>
          )}

          {state.backpackOpen && (
            <div className="absolute inset-y-0 right-0 z-10 flex w-[380px] max-w-full flex-col bg-stone-950/90 p-4 shadow-2xl backdrop-blur">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-lg font-bold text-amber-300"><Backpack size={18} /> Backpack {found}/{total}</div>
                <button onClick={() => engineRef.current?.toggleBackpack()} className="rounded-full p-1 text-amber-100/70 hover:bg-stone-800" title="Close"><X size={18} /></button>
              </div>
              <div className="mb-1 text-xs font-bold uppercase tracking-widest text-amber-400">Explorer tools · tap to use</div>
              <div className="mb-2 grid grid-cols-2 gap-2">
                <button onClick={() => engineRef.current?.openPhone()} className="rounded-xl bg-indigo-800/80 px-2 py-2 text-sm font-semibold hover:bg-indigo-700">📱 Phone (call friends)</button>
                <button onClick={() => engineRef.current?.eatEnergyBar()} className="rounded-xl bg-pink-800/70 px-2 py-2 text-sm font-semibold hover:bg-pink-700">🍬 Energy Bar ×{state.energyBars}</button>
              </div>
              <div className="mb-3 grid grid-cols-3 gap-2">
                {TOOLS.map((a) => {
                  const has = state.discovered.includes(a.id);
                  const inHand = state.tool === a.tool;
                  return (
                    <button
                      key={a.id}
                      disabled={!has}
                      onClick={() => engineRef.current?.useTool(a.tool!)}
                      title={has ? `${a.name}: ${TOOL_USE[a.tool!]}` : a.zone === 'treehouse' ? 'Find it on the Clubhouse desk' : 'Find it in the dig camp tent'}
                      className={`rounded-xl p-1 text-center ${inHand ? 'bg-emerald-700 ring-2 ring-emerald-300' : has ? 'bg-amber-800/70 hover:bg-amber-700' : 'cursor-not-allowed bg-stone-800/60'}`}
                    >
                      <div className="mb-1 h-12 overflow-hidden rounded-lg bg-stone-900">
                        {has ? <Thumb a={a} /> : <div className="flex h-full items-center justify-center text-2xl font-bold text-stone-600">?</div>}
                      </div>
                      <div className={`text-[10px] font-semibold leading-tight ${has ? 'text-amber-50' : 'text-stone-500'}`}>{has ? (inHand ? 'In hand' : a.name.replace("Explorer's ", '').replace('Oil ', '').replace('Field ', '').replace('Magnifying Glass', 'Magnifier').replace('Explorer ', '')) : a.zone === 'treehouse' ? 'Clubhouse' : 'Dig camp'}</div>
                    </button>
                  );
                })}
              </div>
              <div className="mb-1 text-xs font-bold uppercase tracking-widest text-amber-400">Treasures · tap one to hold it</div>
              <div className="grid flex-1 auto-rows-min grid-cols-3 gap-2 overflow-y-auto">
                {TREASURES.map((a) => {
                  const has = state.discovered.includes(a.id);
                  const held = state.item === a.id;
                  return (
                    <button key={a.id} disabled={!has} onClick={() => engineRef.current?.holdItemById(a.id)} title={has ? (held ? 'Put it back' : 'Hold it in your hand') : ''}
                      className={`rounded-xl p-2 text-center ${held ? 'bg-emerald-700 ring-2 ring-emerald-300' : has ? 'bg-amber-900/50 hover:bg-amber-800' : 'cursor-default bg-stone-800/60'}`}>
                      <div className="mb-1 h-16 overflow-hidden rounded-lg bg-stone-900">
                        {has ? <Thumb a={a} /> : <div className="flex h-full items-center justify-center text-3xl font-bold text-stone-600">?</div>}
                      </div>
                      <div className={`text-[11px] font-semibold leading-tight ${has ? 'text-amber-50' : 'text-stone-500'}`}>{has ? (held ? 'In hand ✓' : a.name) : ZONES[a.zone].name}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bottom: VR button + help */}
          <div className={`pointer-events-none absolute bottom-0 flex flex-col gap-3 ${state.zone === 'treehouse' ? 'left-0 items-start p-2' : 'inset-x-0 items-center p-4'}`}>
            {showHelp && (
              <div className="pointer-events-auto max-w-xl rounded-2xl bg-stone-950/80 px-5 py-4 text-sm shadow-xl backdrop-blur">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold text-amber-300">How to explore</span>
                  <button className="text-amber-100/60 hover:text-amber-100" onClick={() => setShowHelp(false)}>Hide</button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="flex gap-2">
                    <MousePointerClick size={18} className="shrink-0 text-amber-400" />
                    <span><b>Desktop:</b> drag to look, WASD/arrows to walk (outside the Clubhouse), click glowing artifacts, signs and portals. B opens the backpack; tap a tool there to use it. Esc closes panels.</span>
                  </div>
                  <div className="flex gap-2">
                    <Gamepad2 size={18} className="shrink-0 text-amber-400" />
                    <span><b>Quest 3:</b> point + trigger to select or teleport, left stick to walk, right stick to snap-turn, B or Y opens the backpack; tools appear in your left hand. Hand pinch works too.</span>
                  </div>
                </div>
              </div>
            )}
            <div className={`pointer-events-auto flex items-center gap-2 ${state.zone === 'treehouse' ? 'hub-compact' : 'gap-3'}`}>
              <div id="vr-button-slot" />
              <div className="flex items-center gap-2">
              {state.zone !== 'treehouse' && <button
                onClick={() => engineRef.current?.toggleBackpack()}
                className={`flex items-center gap-1 rounded-full px-4 py-3 text-xs font-semibold ${state.backpackOpen ? 'bg-amber-600 text-white' : 'bg-stone-900/80 text-amber-100/80 hover:bg-stone-800'}`}
                title="Backpack (B)"
              >
                <Backpack size={14} /> Backpack {found}/{total}
              </button>}
              <button
                onClick={() => engineRef.current?.toggleVoice()}
                className="flex items-center gap-1 rounded-full bg-stone-900/80 px-4 py-3 text-xs font-semibold text-amber-100/80 hover:bg-stone-800"
                title="Narrator voice on/off"
              >
                {state.voiceOn ? <Volume2 size={14} /> : <VolumeX size={14} />}{state.zone === 'treehouse' ? '' : ` Voice ${state.voiceOn ? 'on' : 'off'}`}
              </button>
              <button
                onClick={() => { if (confirm('Reset all collected artifacts?')) engineRef.current?.resetProgress(); }}
                className="flex items-center gap-1 rounded-full bg-stone-900/80 px-4 py-3 text-xs font-semibold text-amber-100/80 hover:bg-stone-800"
                title="Reset progress"
              >
                <RotateCcw size={14} />{state.zone === 'treehouse' ? '' : ' Reset'}
              </button>
              <button onClick={onHome} className="flex items-center gap-1 rounded-full bg-stone-900/80 px-4 py-3 text-xs font-semibold text-amber-100/80 hover:bg-stone-800" title="Back to the title screen">
                <Home size={14} />{state.zone === 'treehouse' ? '' : ' Title'}
              </button>
              {!showHelp && (
                <button onClick={() => setShowHelp(true)} className="rounded-full bg-stone-900/80 px-4 py-3 text-xs font-semibold text-amber-100/80 hover:bg-stone-800">Help</button>
              )}
              </div>
            </div>
          </div>
      </div>
    </div>
  );
}
