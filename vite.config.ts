import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Собранная страница лежит в docs/, оттуда её отдаёт GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: { outDir: 'docs', emptyOutDir: true, target: 'es2020', assetsInlineLimit: 0 },
});
