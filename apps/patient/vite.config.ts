import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const API = process.env.API_URL ?? 'http://localhost:3001';
const DAY = 24 * 60 * 60;

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    // Offline support: the app shell and pictograms are precached; hospital content (/api) is
    // network-first with a cached fallback; floor plans and photos (/media) are cache-first.
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Hospital Info Desk',
        short_name: 'Info Desk',
        description: 'Aspatal mein kya karna hai aur kahan jaana hai',
        lang: 'hi-Latn',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#12743b',
        background_color: '#ffffff',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/index.html',
        // /admin is a separate app on the same domain; /api and /media are never the SPA.
        navigateFallbackDenylist: [/^\/admin/, /^\/api\//, /^\/media\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/admin'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 60, maxAgeSeconds: 14 * DAY },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/media/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'media',
              expiration: { maxEntries: 100, maxAgeSeconds: 30 * DAY },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': API, '/media': API },
  },
});
