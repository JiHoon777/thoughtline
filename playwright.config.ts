import { defineConfig } from '@playwright/test';

// The web build in the installed Google Chrome. Each run builds and serves its own copy:
// a server already on the port may belong to another checkout.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: 'http://localhost:4173', locale: 'ko-KR', trace: 'on-first-retry' },
  projects: [{ name: 'chrome', use: { channel: 'chrome' } }],
  webServer: {
    command: 'pnpm exec vite build && pnpm exec vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
  },
});
