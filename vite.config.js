import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep esbuild's temp files inside the workspace. On some Windows machines the
// default user Temp directory denies esbuild permission to remove its own
// transpile files; a local, writable directory avoids that build failure.
const root = path.dirname(fileURLToPath(import.meta.url));
const tmp = path.join(root, '.tmp');
fs.mkdirSync(tmp, { recursive: true });
process.env.TMP = tmp;
process.env.TEMP = tmp;
process.env.TMPDIR = tmp;

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 4173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    minify: 'esbuild',
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1800
  }
});
