/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Для одного файла достаточно woff2-шрифтов KaTeX: остальные форматы выкидываем. */
function katexWoff2Only(): Plugin {
  return {
    name: 'katex-woff2-only',
    enforce: 'pre',
    transform(code, id) {
      if (!/katex(\.min)?\.css$/.test(id)) return null;
      return code.replace(/,\s*url\([^)]*\.(?:woff|ttf)\)\s*format\("(?:woff|truetype)"\)/g, '');
    },
  };
}

// Сайт живёт на https://davidvini06.github.io/matan3-trainer/. Всё собрано в один index.html,
// а маршруты — в hash, поэтому относительный base работает и там, и при открытии файла с диска.
export default defineConfig({
  base: './',
  plugins: [katexWoff2Only(), react(), viteSingleFile()],
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 8000 },
  test: { include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'], environment: 'node', testTimeout: 60000 },
});
