import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';

test('[SEC-10d · A07:2025 · API2:2023 · CWE-613] changing the password ends the other sessions', async ({
  detects,
  freshUser: { user, api: laptop },
  request,
}) => {
  detects('SEC-10d');
  // A second session, e.g. a stolen token or a forgotten public computer.
  const login = await laptop.login(user.email, user.password);
  const other = new ApiClient(request, (await login.json()).token);
  expect((await other.me()).status()).toBe(200);

  expect((await laptop.changePassword(user.password, 'Brand-new-pass-1')).status()).toBe(204);

  expect((await other.me()).status(), 'the other session must be signed out').toBe(401);
});
