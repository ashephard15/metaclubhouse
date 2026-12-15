import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/cinzel/latin-900.css';

// handwriting for notes and journals drawn on canvases: load it before any panel is drawn
void document.fonts?.load('40px "Patrick Hand"');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
