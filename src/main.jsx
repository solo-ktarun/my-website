import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

/* The finished site already has every word in its HTML (see vite.config.js) and React only takes over. With reduced motion the page is laid out differently, so there it is drawn anew. */
const root = document.getElementById('root');
if (root.firstElementChild && !matchMedia('(prefers-reduced-motion: reduce)').matches) hydrateRoot(root, <App />);
else createRoot(root).render(<App />);
