import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-10c · A07:2025 · API2:2023 · CWE-640] a password reset link works only once', async ({
  detects,
  freshUser: { user, api },
}) => {
  detects('SEC-10c');
  const token = await api.resetToken(user.email);

  expect((await api.confirmReset(token, 'First-new-pass-1')).status()).toBe(204);
  // Whoever later finds the link (mailbox, browser history, proxy log) must not reuse it.
  const reuse = await api.confirmReset(token, 'Attacker-pass-1');

  expect(reuse.status(), 'a used reset token must be refused').toBe(400);
  expect((await api.login(user.email, 'First-new-pass-1')).status()).toBe(200);
});
