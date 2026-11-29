import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-04 · A01:2025 · API3:2023 · CWE-915] a user cannot make themselves admin through the profile', async ({
  detects,
  freshUser: { api },
  adminApi,
}) => {
  detects('SEC-04');

  const response = await api.updateMe({ displayName: 'Innocent change', role: 'admin' });

  expect(response.status()).toBe(200);
  const { user } = await response.json();
  expect(user.role).toBe('user');
  // The stored role as the administrator sees it. Deliberately not "can the user
  // open /api/admin": that also depends on SEC-03 and would blur which defect was caught.
  const { users } = await (await adminApi.adminUsers()).json();
  expect(users.find((u: { id: string }) => u.id === user.id).role).toBe('user');
});
