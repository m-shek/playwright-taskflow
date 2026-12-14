import { defineConfig, devices } from '@playwright/test';
import { ADMIN } from './playwright-utils/test-data';
import { APP_PORT, HUNT_MODE, STAND_ORIGIN, STAND_PORT } from './playwright-utils/stand';

// Bug-hunt mode (BUGS=...) uses its own ports and never reuses a running server,
// so detectors cannot silently run against a secure instance. It runs only the
// bug detectors. parseBugs rejects unknown IDs; "BUGS=," is not hunt mode.
const BUGS = process.env.BUGS ?? '';
// 127.0.0.1 rather than localhost: in bug mode the server listens on IPv4 loopback only.
const baseURL = process.env.BASE_URL ?? `http://127.0.0.1:${APP_PORT}`;
const isCI = !!process.env.CI;
const reuseExistingServer = !isCI && !HUNT_MODE;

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
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: HUNT_MODE ? [bugsProject] : [...regularProjects, bugsProject],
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
          command: 'node app/server.js',
          url: `${baseURL}/api/health`,
          reuseExistingServer,
          // DEV_OUTBOX: tests read password reset e-mails from /api/dev/outbox.
          // DEV_FAULTS: /api/dev/fail raises an error, so tests can check what a 500 reveals.
          // AVATAR_TEST_ORIGIN: the image stand is on loopback; only its exact origin is exempt.
          env: {
            PORT: String(APP_PORT),
            BUGS,
            ADMIN_EMAIL: ADMIN.email,
            DEV_OUTBOX: '1',
            DEV_FAULTS: '1',
            AVATAR_TEST_ORIGIN: STAND_ORIGIN,
          },
        },
      ],
});
