import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  define: { 'import.meta.env.ON_VERCEL': JSON.stringify(!!process.env.VERCEL) }, // Vercel sets it during a build
  server: {
    proxy: {
      '/api': { target: process.env.API_URL ?? 'http://127.0.0.1:3100', rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
});
