import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const api = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL?.trim();
    if (api !== '/api' && api !== '/api/') {
      let url: URL | undefined;
      try { if (api) url = new URL(api); } catch { /* handled below */ }
      if (!url || url.protocol !== 'https:' || !/\/api\/?$/.test(url.pathname) ||
          url.username || url.password || url.search || url.hash ||
          /^(?:localhost|.*\.localhost|127\..*|0\.0\.0\.0|\[::1\])$/i.test(url.hostname)) {
        throw new Error('Production builds require VITE_API_URL=/api (same-origin proxy) or an HTTPS backend URL ending in /api.');
      }
    }
  }
  return { plugins: [react()] };
});
