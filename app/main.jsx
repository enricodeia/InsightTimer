import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { hydrateFromHash } from './store.js';

hydrateFromHash();

const assets = window.__IT_ASSETS__;
const fonts = window.__IT_FONTS__;

createRoot(document.getElementById('root')).render(<App assets={assets} fonts={fonts} />);
