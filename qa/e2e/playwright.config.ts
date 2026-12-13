import { defineConfig, devices } from '@playwright/test';
import { env } from './support/env';

// Test data dates ("3 days ago") are worked out in Node; use the same zone
// as the browser so both sides agree on what today is.
process.env.TZ = 'Asia/Colombo';

/**
 * AgroMaster end-to-end tests.
 *
 * The suite drives the real web app against a real backend. It needs the
 * backend, Postgres and Mailpit running (see qa/README.md). By default it
 * builds the web app and serves it with `vite preview`. Set E2E_BASE_URL to
 * test an app that is already running somewhere else instead.
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  // A stray test.only must never reach CI and silently skip everything else.
  forbidOnly: !!process.env.CI,
  // Retry in CI only, so a flaky test shows up as "flaky" in the report
  // instead of being hidden on a developer's machine.
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    ...(process.env.CI ? [['github'] as const] : []),
  ],

  use: {
    baseURL: env.baseUrl,
    // Evidence for failed tests: a trace for the first retry, plus screenshot
    // and video of the failure itself.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // Sri Lankan farmers are the users; dates and money are checked as they see them.
    locale: 'en-GB',
    timezoneId: 'Asia/Colombo',
  },

  projects: [
    {
      name: 'desktop-chrome',
      use: { ...devices['Desktop Chrome'] },
      grepInvert: /@mobile-only/,
    },
    {
      // Most farmers use a phone. The key journeys, tagged @mobile, run here
      // as well as on desktop; @mobile-only tests check the phone layout and
      // run only here.
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
      grep: /@mobile/,
    },
  ],

  webServer: env.externalApp
    ? undefined
    : {
        command: 'npm run build && npm run preview -- --port 4173 --strictPort',
        cwd: '../../frontend-web',
        url: env.baseUrl,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        stdout: 'ignore',
        stderr: 'pipe',
      },
});
