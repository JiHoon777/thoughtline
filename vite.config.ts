/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// Tauri expects a fixed dev port and serves the built files from dist/.
export default defineConfig({
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/prototype/**'] },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  base: './',
  build: { target: 'es2022', outDir: 'dist' },
  // Only this checkout's src: worktrees under .claude/ hold other branches' tests.
  test: { include: ['src/**/*.test.ts'] },
});
