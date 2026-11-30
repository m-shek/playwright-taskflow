import { test, expect } from '../../playwright-utils/fixtures';

test('[FN-06 · session state · A07:2025 · CWE-613] a blocked user is signed out at once', async ({ detects, freshUser: { api }, adminApi }) => {
  detects('FN-06');
  expect((await api.me()).status()).toBe(200);

  expect((await adminApi.blockUser(await api.myId())).status()).toBe(204);

  // FR-12.3: the token issued before the block stops working immediately.
  expect((await api.me()).status()).toBe(401);
});
