import { lazy, Suspense, useEffect, useState } from 'react';
import Title from './screens/Title';
import { flush } from './online/tracker';

const Game = lazy(() => import('./Game'));
const Teacher = lazy(() => import('./screens/Teacher'));

/** Title screen first, then the game. Teachers open the classroom pages with #teacher. */
export default function App() {
  const [hash, setHash] = useState(location.hash);
  // ?play skips the title screen (handy for testing)
  const [playing, setPlaying] = useState(() => new URLSearchParams(location.search).has('play'));
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const loading = <div className="fixed inset-0 flex items-center justify-center bg-stone-950 font-title text-2xl text-amber-200">Loading…</div>;

  if (hash.startsWith('#teacher')) return <Suspense fallback={loading}><Teacher /></Suspense>;
  if (!playing) return <Title onPlay={() => setPlaying(true)} />;
  return (
    <Suspense fallback={loading}>
      <Game onHome={async () => { await flush(); location.href = location.pathname; }} />
    </Suspense>
  );
}
