import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { writeFileSync, mkdirSync } from 'fs';

// The public homepage (public/index.html) is plain HTML. It needs the same keys the
// portal uses, so write them to /config.js at build time. They are never stored in the repo.
function writeConfig(mode) {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
  return {
    name: 'write-public-config',
    closeBundle() {
      const cfg = {
        supabaseUrl: env.VITE_SUPABASE_URL || '',
        supabaseKey: env.VITE_SUPABASE_ANON_KEY || '',
        web3formsKey: env.VITE_WEB3FORMS_KEY || '',
      };
      mkdirSync('dist', { recursive: true });
      writeFileSync('dist/config.js', 'window.MUSES_CONFIG=' + JSON.stringify(cfg) + ';');
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), writeConfig(mode)],
  build: { rollupOptions: { input: { app: resolve(__dirname, 'app.html'), studio: resolve(__dirname, 'studio/index.html') } } },
}));
