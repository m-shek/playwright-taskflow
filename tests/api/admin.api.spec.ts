import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// FR-12: roles and administration. Access-control detectors are in tests/bugs (SEC-03, SEC-06).

test.describe('Admin API', () => {
  test('the admin sees every user with role, status and task count', { tag: ['@FR-12.2', '@FR-12.4'] }, async ({ adminApi, freshUser }) => {
    await freshUser.api.task({ title: uniqueTitle() });
    await freshUser.api.task({ title: uniqueTitle() });

    const response = await adminApi.adminUsers();

    expect(response.status()).toBe(200);
    const { users } = await response.json();
    const listed = users.find((u: { email: string }) => u.email === freshUser.user.email);
    expect(listed).toEqual({
      id: expect.any(String),
      username: freshUser.user.username,
      email: freshUser.user.email,
      displayName: '',
      role: 'user',
      timeZone: null,
      avatar: null,
      blocked: false,
      taskCount: 2,
    });
  });

  test('a blocked user loses current sessions and cannot log in again', { tag: '@FR-12.3' }, async ({
    adminApi,
    freshUser,
    request,
  }) => {
    const { user: me } = await (await freshUser.api.me()).json();

    expect((await adminApi.blockUser(me.id)).status()).toBe(204);

    expect((await freshUser.api.me()).status()).toBe(401);
    const login = await new ApiClient(request).login(freshUser.user.email, freshUser.user.password);
    expect(login.status()).toBe(403);
    expect(await login.json()).toEqual({ error: { message: 'Account is blocked' } });
    const { users } = await (await adminApi.adminUsers()).json();
    expect(users.find((u: { id: string }) => u.id === me.id).blocked).toBe(true);
  });

  test('blocking an unknown user returns 404', async ({ adminApi }) => {
    expect((await adminApi.blockUser('00000000-0000-0000-0000-000000000000')).status()).toBe(404);
  });

  test('the admin cannot block themselves', async ({ adminApi }) => {
    const { user } = await (await adminApi.me()).json();

    const response = await adminApi.blockUser(user.id);

    expect(response.status()).toBe(422);
    expect((await adminApi.me()).status()).toBe(200);
  });

  test('registering with a non-admin email never grants the admin role', { tag: '@FR-12.1' }, async ({ anonApi }) => {
    const response = await anonApi.register(buildUser());

    expect((await response.json()).user.role).toBe('user');
  });
});
