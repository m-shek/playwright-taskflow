import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser } from '../../playwright-utils/test-data';

test('[SEC-03 · A01:2025 · API5:2023 · CWE-862] a regular user cannot call admin functions', async ({ detects, freshUser, anonApi, request }) => {
  detects('SEC-03');
  const victim = buildUser();
  expect((await anonApi.register(victim)).status()).toBe(201);

  const list = await freshUser.api.adminUsers();
  expect(list.status(), 'GET /api/admin/users').toBe(403);
  expect(JSON.stringify(await list.json())).not.toContain(victim.email);

  const victimId = (await (await new ApiClient(request).login(victim.email, victim.password)).json()).user.id;
  const block = await freshUser.api.blockUser(victimId);
  expect(block.status(), 'POST /api/admin/users/:id/block').toBe(403);
  expect((await anonApi.login(victim.email, victim.password)).status(), 'the victim can still log in').toBe(200);
});
