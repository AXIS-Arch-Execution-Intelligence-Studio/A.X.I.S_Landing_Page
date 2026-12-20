import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5174, allowedHosts: ['.trycloudflare.com'] },
  build: { target: 'es2022', sourcemap: false },
});
