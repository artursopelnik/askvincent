import { defineConfig, devices } from '@playwright/test';

// Prüft den fertigen Build: erst npm run build, dann npm run test:e2e
const port = Number(process.env.PORT) || 4321;
export default defineConfig({
  testDir: 'e2e',
  workers: 4,
  use: { baseURL: `http://localhost:${port}`, locale: 'de-DE', contextOptions: { reducedMotion: 'reduce' } },
  // --ignore-lock: Sonst startet Astro 7 die Vorschau bei KI-Agenten im Hintergrund, und sie bliebe nach den Tests offen
  webServer: { command: `npx astro preview --ignore-lock --port ${port}`, port, reuseExistingServer: false },
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] } },
    { name: 'handy', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] } },
    { name: 'handy-320', use: { ...devices['Desktop Chrome'], viewport: { width: 320, height: 640 }, permissions: ['clipboard-read', 'clipboard-write'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
