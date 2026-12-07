import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  // Performance metrics are measured against a live external backend
  // (Render + Cloudinary) — concurrent workers contend for that same
  // network/origin and skew timings, so tests run one at a time.
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
