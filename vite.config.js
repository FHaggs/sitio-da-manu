import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o build funciona aberto em qualquer pasta ou servidor.
  base: './',
  server: { host: true, port: 5173 },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
});
