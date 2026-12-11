/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// Tauri expects a fixed dev port and serves the built files from dist/.
export default defineConfig(({ mode }) => ({
  plugins: [svelte()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/prototype/**'] },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  base: './',
  build: { target: 'es2022', outDir: 'dist' },
  resolve: mode === 'test' ? { conditions: ['browser'] } : undefined, // Svelte's runes do nothing in its server build
  test: { include: ['src/**/*.test.ts'] },
}));
