import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from '../popup/App';
import '../popup/styles/global.css';
import { setWalletSurface } from '../popup/utils/surface';

setWalletSurface('sidepanel');

const root = document.getElementById('root')!;
createRoot(root).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>
);
