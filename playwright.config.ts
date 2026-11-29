import { defineConfig, devices } from '@playwright/test';
import { ADMIN } from './playwright-utils/test-data';
import { parseBugs } from './app/bugs.js';

// Bug-hunt mode (BUGS=...) uses its own port and never reuses a running server,
// so detectors cannot silently run against a secure instance. It runs only the
// bug detectors. parseBugs rejects unknown IDs; "BUGS=," is not hunt mode.
const BUGS = process.env.BUGS ?? '';
const huntMode = parseBugs(BUGS).size > 0;
const PORT = Number(process.env.PORT ?? (huntMode ? 3100 : 3000));
// 127.0.0.1 rather than localhost: in bug mode the server listens on IPv4 loopback only.
const baseURL = process.env.BASE_URL ?? `http://127.0.0.1:${PORT}`;
const isCI = !!process.env.CI;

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
  reporter: isCI ? [['list'], ['html', { open: 'never' }], ['github']] : [['list'], ['html']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: huntMode ? [bugsProject] : [...regularProjects, bugsProject],
  // Starts the app under test unless BASE_URL points at an already running instance.
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'node app/server.js',
        url: `${baseURL}/api/health`,
        reuseExistingServer: !isCI && !huntMode,
        // DEV_OUTBOX: tests read password reset e-mails from /api/dev/outbox.
        env: { PORT: String(PORT), BUGS, ADMIN_EMAIL: ADMIN.email, DEV_OUTBOX: '1' },
      },
});
