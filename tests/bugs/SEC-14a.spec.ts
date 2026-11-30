import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-14a · A09:2025 · CWE-778] a failed login is written to the security log', async ({
  detects,
  freshUser: { user, api },
  anonApi,
  adminApi,
}) => {
  detects('SEC-14a');

  expect((await anonApi.login(user.email, 'not-the-password')).status()).toBe(401);

  // FR-22.1: password guessing must leave a trace an administrator can see.
  const events = await adminApi.audit({ type: 'login_failed', email: user.email });
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ userId: await api.myId(), details: { reason: 'wrong_password' } });
});
