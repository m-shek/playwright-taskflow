import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ApiClient } from './api-client';
import { COVERAGE, coverageOptions } from './coverage';
import { ADMIN, buildUser, type NewUser } from './test-data';

export const AUTH_FILE = 'playwright/.auth/user.json';
export const TOKEN_KEY = 'taskflow.token';

type Fixtures = {
  /** Unauthenticated API client. */
  anonApi: ApiClient;
  /** Freshly registered user and an API client signed in as that user. */
  freshUser: { user: NewUser; api: ApiClient };
  /** API client signed in as the same user as the browser storage state. */
  api: ApiClient;
  /** API client signed in as the administrator (registered on first use). */
  adminApi: ApiClient;
  /**
   * Marks the current test as a detector for a planted defect. When the server
   * runs with that defect switched on, the test is expected to fail (test.fail),
   * so a green run proves the detector caught it.
   */
  detects: (bugId: string) => void;
  /** Opens a page signed in with the given session token (no UI login). */
  signIn: (page: Page, token: string) => Promise<void>;
};

type WorkerFixtures = {
  /** Planted defects reported by GET /api/health. */
  enabledBugs: string[];
};

/** Reads the session token that auth.setup.ts saved into the storage state. */
function tokenFromStorageState(): string {
  const state = JSON.parse(readFileSync(AUTH_FILE, 'utf-8'));
  const entry = state.origins
    .flatMap((origin: { localStorage: { name: string; value: string }[] }) => origin.localStorage)
    .find((item: { name: string }) => item.name === TOKEN_KEY);
  if (!entry) throw new Error(`No ${TOKEN_KEY} in ${AUTH_FILE}. Did the setup project run?`);
  return entry.value;
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  enabledBugs: [
    async ({ playwright }, use, workerInfo) => {
      const context = await playwright.request.newContext({ baseURL: workerInfo.project.use.baseURL });
      const response = await context.get('/api/health');
      // Without this, a server that is down or misconfigured surfaces later as a JSON parse error.
      expect(response.ok(), `GET /api/health answered ${response.status()}: is the app running?`).toBe(true);
      const health = await response.json();
      await context.dispose();
      await use(health.bugs ?? []);
    },
    { scope: 'worker' },
  ],

  detects: async ({ enabledBugs }, use) => {
    await use((bugId) => {
      test.info().annotations.push({ type: 'detects', description: bugId });
      test.fail(enabledBugs.includes(bugId), `${bugId} is switched on: this detector must catch it`);
    });
  },

  signIn: async ({}, use) => {
    await use(async (page, token) => {
      await page.addInitScript(
        ([key, value]) => {
          // Only on first load: a later logout in the same page must stay effective.
          if (!sessionStorage.getItem('taskflow.signed-in')) {
            localStorage.setItem(key, value);
            sessionStorage.setItem('taskflow.signed-in', '1');
          }
        },
        [TOKEN_KEY, token],
      );
    });
  },

  // COVERAGE=1: records the JavaScript this page runs (see coverage.ts). Otherwise the stock page.
  page: async ({ page, browserName }, use) => {
    if (!COVERAGE || browserName !== 'chromium') return use(page);
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    // A test may have closed its page; that page's data is lost, the rest of the run is not.
    const data = await page.coverage.stopJSCoverage().catch(() => []);
    if (!data.length) return;
    const { CoverageReport } = await import('monocart-coverage-reports');
    await new CoverageReport(coverageOptions('pages')).add(data);
  },

  anonApi: async ({ request }, use) => {
    await use(new ApiClient(request));
  },

  freshUser: async ({ request }, use) => {
    const user = buildUser();
    const api = new ApiClient(request);
    await api.signUp(user);
    await use({ user, api });
  },

  api: async ({ request }, use) => {
    await use(new ApiClient(request, tokenFromStorageState()));
  },

  adminApi: async ({ request }, use) => {
    const api = new ApiClient(request);
    // Parallel workers race to create the admin: whoever loses gets 409 and logs in.
    const created = await api.register(ADMIN);
    expect([201, 409]).toContain(created.status());
    const login = await api.login(ADMIN.email, ADMIN.password);
    expect(login.status()).toBe(200);
    const { token, user } = await login.json();
    expect(user.role, 'ADMIN_EMAIL must be passed to the server').toBe('admin');
    await use(new ApiClient(request, token));
  },
});

export { expect };
