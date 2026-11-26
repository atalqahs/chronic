import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs a production build (same base path as GitHub Pages) in Chromium with iPhone 15 Pro
 * emulation. Real WebKit is not available in CI here — see docs/KNOWN_ISSUES.md.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/chronic/',
    trace: 'off',
    ...devices['iPhone 15 Pro'],
    browserName: 'chromium',
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/chronic/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
