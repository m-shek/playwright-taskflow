import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { startClockServer } from '../../playwright-utils/server-process';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// FR-22.5: the security log keeps 90 days and at most AUDIT_MAX_ROWS rows. A private server with a
// small cap and a clock the test moves; the shared server keeps the default 100 000.

const DAY = 24 * 60 * 60 * 1000;
const unknownEmail = () => `nobody-${uniqueId()}@example.test`;

test.describe('Security log retention (FR-22.5)', () => {
  let server: Awaited<ReturnType<typeof startClockServer>>;
  let request: APIRequestContext;
  let admin: ApiClient;
  let adminUser: ReturnType<typeof buildUser>;
  // A session lasts eight hours; after a jump of days the admin signs in again.
  const moveClock = async (ms: number) => {
    await server.setTime(ms);
    const login = await admin.login(adminUser.email, adminUser.password);
    expect(login.status()).toBe(200);
    admin = new ApiClient(request, (await login.json()).token);
  };

  test.beforeEach(async ({ playwright }) => {
    const email = `admin-${uniqueId()}@example.test`;
    server = await startClockServer({ ADMIN_EMAIL: email, AUDIT_MAX_ROWS: '10' });
    request = await playwright.request.newContext({ baseURL: server.url });
    admin = new ApiClient(request);
    adminUser = { ...buildUser(), email };
    await admin.signUp(adminUser);
  });

  test.afterEach(async () => {
    await request.dispose();
    await server.stop();
  });

  test('a flood of reset requests for unknown e-mails keeps only the newest rows', { tag: '@FR-22.5' }, async () => {
    const emails = Array.from({ length: 15 }, unknownEmail);
    for (const email of emails) expect((await admin.requestReset(email)).status()).toBe(202);

    const events = await admin.audit({ limit: 200 });
    expect(events, 'the cap of 10 rows holds').toHaveLength(10);
    const resets = events.filter((e) => e.type === 'password_reset_requested').map((e) => e.email);
    expect(resets, 'the newest ten requests, newest first').toEqual(emails.slice(-10).reverse());
  });

  test('rows older than 90 days are dropped; younger ones stay', { tag: '@FR-22.5' }, async () => {
    const old = unknownEmail();
    const young = unknownEmail();
    await admin.requestReset(old);
    await moveClock(server.now + 30 * DAY);
    await admin.requestReset(young);

    // 90 days after the first request, to the millisecond: still kept (the sign-in writes a row and runs the check).
    await moveClock(server.now + 90 * DAY);
    expect((await admin.audit({ email: old })).length, 'exactly 90 days old is kept').toBe(1);

    // A little more than an hour later the hourly check runs again.
    await moveClock(server.now + 90 * DAY + 61 * 60 * 1000);
    expect(await admin.audit({ email: old }), 'older than 90 days').toEqual([]);
    expect((await admin.audit({ email: young })).length, '61 days old').toBe(1);
  });
});
