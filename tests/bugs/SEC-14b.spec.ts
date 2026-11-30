import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-14b · A09:2025 · CWE-532] the security log never contains the password', async ({
  detects,
  freshUser: { user, api },
  anonApi,
  adminApi,
}) => {
  detects('SEC-14b');

  expect((await anonApi.login(user.email, user.password)).status()).toBe(200);

  // FR-22.2: whoever reads the log must not learn the password.
  const events = await adminApi.audit({ userId: await api.myId() });
  expect(events.map((event) => event.type)).toContain('login_succeeded');
  expect(JSON.stringify(events)).not.toContain(user.password);
});
