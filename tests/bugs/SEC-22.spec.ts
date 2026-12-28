import { test, expect } from '../../playwright-utils/fixtures';
import { requestResetWithHeaders } from '../../playwright-utils/api-client';

test('[SEC-22 · A07:2025 · API2:2023 · CWE-640] a forged Host header does not redirect the reset link', async ({
  detects,
  freshUser: { user, api },
  baseURL,
}) => {
  detects('SEC-22');
  // The attacker asks for a reset of the victim's account through their own Host.
  expect(await requestResetWithHeaders(baseURL!, user.email, { host: 'evil.example' })).toBe(202);

  const [mail] = await api.outbox(user.email);
  expect(mail, 'a reset e-mail').toBeDefined();
  // FR-19.5: the victim's link still points at APP_URL, so the token never reaches evil.example.
  expect(new URL(mail.link).origin).toBe(new URL(baseURL!).origin);
});
