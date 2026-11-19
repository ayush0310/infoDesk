import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { prefetch } from './lib/api';
import { warmOfflineCache } from './lib/offline';

// Start the requests this page needs right away (they would otherwise run one after another).
const path = window.location.pathname;
prefetch([
  '/api/config',
  ...(path === '/' ? ['/api/notices'] : []),
  ...(path.startsWith('/journey')
    ? ['/api/flows', '/api/floors', '/api/locations', '/api/routes']
    : []),
  ...(path.startsWith('/map') ? ['/api/floors', '/api/locations', '/api/routes'] : []),
  ...(path.startsWith('/doctors') ? ['/api/doctors'] : []),
  ...(path.startsWith('/facilit') || path === '/help' ? ['/api/facilities'] : []),
]);
warmOfflineCache();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
