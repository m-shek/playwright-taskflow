import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, type AuditEvent } from '../../playwright-utils/api-client';
import { ADMIN, uniqueId } from '../../playwright-utils/test-data';

// Stage 6: the security log (FR-22.1) and what must never get into it (FR-22.2).
// The log is shared by parallel tests, so every query filters by a fresh user or e-mail.

const secrets = (events: AuditEvent[]) => JSON.stringify(events);

test.describe('What is logged (FR-22.1)', () => {
  test('a login is logged with the user, the e-mail and the address, and without the password or the token', async ({
    freshUser: { user, api },
    anonApi,
    adminApi,
  }) => {
    const login = await anonApi.login(user.email, user.password);
    const { token } = await login.json();

    const [event] = await adminApi.audit({ userId: await api.myId(), type: 'login_succeeded' });

    expect(event).toMatchObject({ type: 'login_succeeded', userId: await api.myId(), email: user.email, actorId: null, details: {} });
    expect(event.ip).toMatch(/127\.0\.0\.1|::1/);
    expect(Date.parse(event.at)).toBeGreaterThan(Date.now() - 60_000);
    expect(secrets([event])).not.toContain(user.password);
    expect(secrets([event])).not.toContain(token);
  });

  test('failed logins are logged with the reason: wrong password, unknown e-mail, blocked account', async ({
    freshUser: { user, api },
    anonApi,
    adminApi,
  }) => {
    const stranger = `nobody_${uniqueId()}@example.test`;
    expect((await anonApi.login(user.email, 'Wrong-pass-1')).status()).toBe(401);
    expect((await anonApi.login(stranger, 'Wrong-pass-2')).status()).toBe(401);
    expect((await adminApi.blockUser(await api.myId())).status()).toBe(204);
    expect((await anonApi.login(user.email, user.password)).status()).toBe(403);

    const mine = await adminApi.audit({ type: 'login_failed', email: user.email });
    const unknown = await adminApi.audit({ type: 'login_failed', email: stranger });

    expect(mine.map((e) => e.details.reason)).toEqual(['blocked', 'wrong_password']);
    expect(unknown).toEqual([expect.objectContaining({ userId: null, email: stranger, details: { reason: 'unknown_email' } })]);
    expect(secrets([...mine, ...unknown])).not.toMatch(/Wrong-pass|Secret-pass/);
  });

  test('the e-mail is stored as the server understood it, and a huge one is cut to 254 characters', async ({ anonApi, adminApi }) => {
    const email = `Loud_${uniqueId()}@Example.TEST`;
    const huge = `${uniqueId()}${'x'.repeat(5000)}@example.test`;
    await anonApi.login(`  ${email} `, 'Wrong-pass-1');
    await anonApi.login(huge, 'Wrong-pass-1');

    expect(await adminApi.audit({ type: 'login_failed', email: email.toLowerCase() })).toHaveLength(1);
    expect(await adminApi.audit({ type: 'login_failed', email: huge.slice(0, 254) })).toHaveLength(1);
  });

  test('a locked login is logged as login_locked', async ({ freshUser: { user }, anonApi, adminApi }) => {
    for (let i = 0; i < 5; i++) expect((await anonApi.login(user.email, `Wrong-pass-${i}`)).status()).toBe(401);
    expect((await anonApi.login(user.email, user.password)).status()).toBe(429);

    expect(await adminApi.audit({ type: 'login_failed', email: user.email })).toHaveLength(5);
    const locked = await adminApi.audit({ type: 'login_locked', email: user.email });
    expect(locked).toHaveLength(1);
    expect(secrets(locked)).not.toContain(user.password);
  });

  test('logout, a wrong current password and a password change are logged, without passwords', async ({
    freshUser: { user, api },
    adminApi,
    request,
  }) => {
    const id = await api.myId();
    // A second session, which the password change must end.
    expect((await new ApiClient(request).login(user.email, user.password)).status()).toBe(200);
    expect((await api.changePassword('Wrong-current-1', 'Never-used-1')).status()).toBe(403);
    expect((await api.changePassword(user.password, 'Brand-new-pass-1')).status()).toBe(204);
    expect((await api.logout()).status()).toBe(204);

    const events = await adminApi.audit({ userId: id });

    expect(events.slice(0, 3).map((e) => e.type)).toEqual(['logout', 'password_changed', 'password_change_failed']);
    expect(events[1].details).toEqual({ sessionsEnded: 1 });
    expect(secrets(events)).not.toMatch(/Wrong-current|Never-used|Brand-new-pass|Secret-pass/);
  });

  test('a reset request is logged for known and unknown e-mails, and the reset itself without the token', async ({
    freshUser: { user, api },
    anonApi,
    adminApi,
  }) => {
    const id = await api.myId();
    const stranger = `nobody_${uniqueId()}@example.test`;
    expect((await anonApi.requestReset(stranger)).status()).toBe(202);
    const token = await anonApi.resetToken(user.email);
    expect((await anonApi.confirmReset(token, 'Reset-pass-123')).status()).toBe(204);

    const mine = await adminApi.audit({ userId: id });
    const unknown = await adminApi.audit({ email: stranger });

    expect(mine.slice(0, 2).map((e) => [e.type, e.details])).toEqual([
      ['password_reset', {}],
      ['password_reset_requested', { known: true }],
    ]);
    expect(unknown).toEqual([expect.objectContaining({ type: 'password_reset_requested', userId: null, details: { known: false } })]);
    expect(secrets(mine)).not.toContain(token);
    expect(secrets(mine)).not.toContain('Reset-pass-123');
  });

  test('blocking records who blocked whom', async ({ freshUser: { user, api }, adminApi }) => {
    const target = await api.myId();
    expect((await adminApi.blockUser(target)).status()).toBe(204);

    const [event] = await adminApi.audit({ type: 'user_blocked', userId: target });

    expect(event).toMatchObject({ actorId: await adminApi.myId(), userId: target, email: user.email });
  });

  test('a user knocking on an admin endpoint is logged', async ({ freshUser: { api }, adminApi }) => {
    expect((await api.adminUsers()).status()).toBe(403);
    expect((await api.auditResponse()).status()).toBe(403);

    const events = await adminApi.audit({ type: 'admin_access_denied', userId: await api.myId() });

    expect(events.map((e) => e.details)).toEqual([
      { method: 'GET', path: '/api/admin/audit' },
      { method: 'GET', path: '/api/admin/users' },
    ]);
  });

  test('the admin role granted through ADMIN_EMAIL is logged once', async ({ adminApi }) => {
    const events = await adminApi.audit({ type: 'role_granted' });

    expect(events).toEqual([
      expect.objectContaining({ userId: await adminApi.myId(), email: ADMIN.email, details: { role: 'admin', reason: 'ADMIN_EMAIL' } }),
    ]);
  });
});

test.describe('Reading the log (FR-22.1)', () => {
  test('only an administrator can read it', async ({ freshUser: { api }, anonApi }) => {
    expect((await anonApi.auditResponse()).status()).toBe(401);
    expect((await api.auditResponse()).status()).toBe(403);
  });

  test('events come newest first, and limit cuts the list', async ({ freshUser: { user }, anonApi, adminApi }) => {
    for (let i = 0; i < 3; i++) await anonApi.login(user.email, `Wrong-pass-${i}`);

    const all = await adminApi.audit({ email: user.email, type: 'login_failed' });
    const one = await adminApi.audit({ email: user.email, type: 'login_failed', limit: 1 });

    expect(all).toHaveLength(3);
    expect(all.map((e) => e.id)).toEqual([...all.map((e) => e.id)].sort((a, b) => b - a));
    expect(one).toEqual([all[0]]);
  });

  for (const [name, query] of [
    ['an unknown type', { type: 'login' }],
    ['limit 0', { limit: 0 }],
    ['limit 201', { limit: 201 }],
    ['limit abc', { limit: 'abc' }],
    ['a malformed user id', { userId: 'a b' }],
    ['an empty e-mail', { email: '' }],
  ] as const) {
    test(`${name} is a validation error`, async ({ adminApi }) => {
      const response = await adminApi.auditResponse(query);

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe(Object.keys(query)[0]);
    });
  }
});
