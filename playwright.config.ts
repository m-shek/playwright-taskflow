import { defineConfig, devices } from '@playwright/test';
import { ADMIN } from './playwright-utils/test-data';
import { APP_PORT, HUNT_MODE, STAND_ORIGIN, STAND_PORT } from './playwright-utils/stand';
import { COVERAGE, INSPECT_PORT, SERVER_RAW_DIR } from './playwright-utils/coverage';

// Bug-hunt mode (BUGS=...) uses its own ports and never reuses a running server,
// so detectors cannot silently run against a secure instance. It runs only the
// bug detectors. parseBugs rejects unknown IDs; "BUGS=," is not hunt mode.
const BUGS = process.env.BUGS ?? '';
// 127.0.0.1 rather than localhost: in bug mode the server listens on IPv4 loopback only.
const baseURL = process.env.BASE_URL ?? `http://127.0.0.1:${APP_PORT}`;
const isCI = !!process.env.CI;
// A coverage run (COVERAGE=1) needs its own instrumented server, so it never reuses one either.
const reuseExistingServer = !isCI && !HUNT_MODE && !COVERAGE;

const regularProjects = [
  { name: 'setup', testMatch: /auth\.setup\.ts/ },
  { name: 'api', testDir: './tests/api' },
  {
    name: 'ui',
    testDir: './tests/ui',
    use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
    dependencies: ['setup'],
  },
];

// Detectors run in both modes: in secure mode they pass, with BUGS they must fail.
const bugsProject = { name: 'bugs', testDir: './tests/bugs', use: { ...devices['Desktop Chrome'] } };

// CROSS_BROWSER=1: the UI suite in Firefox and WebKit instead of the regular run (npm run test:cross-browser).
// Separate, so the everyday run stays one browser and one install.
const CROSS_BROWSER = process.env.CROSS_BROWSER === '1';
const crossBrowserProjects = [
  { name: 'firefox', device: 'Desktop Firefox' },
  { name: 'webkit', device: 'Desktop Safari' },
].map(({ name, device }) => ({
  name,
  testDir: './tests/ui',
  use: { ...devices[device], storageState: 'playwright/.auth/user.json' },
  dependencies: ['setup'],
}));

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI
    ? [['list'], ['html', { open: 'never' }], ['github'], ['./playwright-utils/defect-reporter.ts']]
    : [['list'], ['html'], ['./playwright-utils/defect-reporter.ts']],
  use: {
    baseURL,
    // FR-17.8: dates follow the browser language; one language everywhere keeps the expected texts stable.
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: HUNT_MODE
    ? [bugsProject]
    : CROSS_BROWSER
      ? // Sign-in through Firefox there: that run installs no Chromium. The saved state works in any browser.
        [{ ...regularProjects[0], use: { ...devices['Desktop Firefox'] } }, ...crossBrowserProjects]
      : [...regularProjects, bugsProject],
  // Writes coverage/server and coverage/pages after the run; see playwright-utils/coverage.ts.
  globalSetup: COVERAGE ? './playwright-utils/coverage-setup.ts' : undefined,
  // Starts the app under test and the local image stand, unless BASE_URL points at a running instance.
  webServer: process.env.BASE_URL
    ? undefined
    : [
        {
          command: 'node scripts/image-stand.mjs',
          url: `${STAND_ORIGIN}/health`,
          reuseExistingServer,
          env: { STAND_PORT: String(STAND_PORT) },
        },
        {
          // Coverage: V8 counters from the start, and a loopback inspector to ask for them at the end.
          command: COVERAGE ? `node --inspect=127.0.0.1:${INSPECT_PORT} app/server.js` : 'node app/server.js',
          url: `${baseURL}/api/health`,
          reuseExistingServer,
          // DEV_OUTBOX: tests read password reset e-mails from /api/dev/outbox.
          // DEV_FAULTS: /api/dev/fail raises an error, so tests can check what a 500 reveals.
          // AVATAR_TEST_ORIGIN: the image stand is on loopback; only its exact origin is exempt.
          env: {
            PORT: String(APP_PORT),
            // FR-19.5: reset links point where the tests open the app.
            APP_URL: baseURL,
            BUGS,
            ADMIN_EMAIL: ADMIN.email,
            DEV_OUTBOX: '1',
            DEV_FAULTS: '1',
            AVATAR_TEST_ORIGIN: STAND_ORIGIN,
            ...(COVERAGE ? { NODE_V8_COVERAGE: SERVER_RAW_DIR } : {}),
          },
        },
      ],
});
