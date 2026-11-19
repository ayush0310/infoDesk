import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const API = process.env.API_URL ?? 'http://localhost:3001';

export default defineConfig({
  base: '/admin/',
  plugins: [react(), tailwindcss()],
  // Staff use the admin on desktop; one bundle keeps it simple.
  build: { chunkSizeWarningLimit: 1000 },
  server: {
    port: 5174,
    strictPort: true,
    proxy: { '/api': API, '/media': API },
  },
});
