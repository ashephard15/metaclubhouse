import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/cinzel/latin-900.css';

// handwriting for notes and journals drawn on canvases: load it before any panel is drawn
void document.fonts?.load('40px "Patrick Hand"');

// testing only (npm run dev, then ?iwer): a pretend Quest 3 with controllers, so the headset view can be checked on a computer
async function devHeadset() {
  if (!import.meta.env.DEV || !new URLSearchParams(location.search).has('iwer')) return;
  const { XRDevice, metaQuest3 } = await import('iwer');
  const dev = new XRDevice(metaQuest3);
  dev.installRuntime({ forceInstall: true });
  dev.position.set(0, 1.6, 0);
  (window as unknown as { xrDevice: unknown }).xrDevice = dev;
}

void devHeadset().then(() => ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
));
