import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// FR-13.1: the profile changes only username and displayName.
// The mass-assignment detector (role field) is tests/bugs/SEC-04.spec.ts.

test.describe('Profile API', { tag: '@FR-13.1' }, () => {
  test('updates the display name and trims it', async ({ freshUser: { api } }) => {
    const response = await api.updateMe({ displayName: '  Marina QA  ' });

    expect(response.status()).toBe(200);
    expect((await response.json()).user.displayName).toBe('Marina QA');
    expect((await (await api.me()).json()).user.displayName).toBe('Marina QA');
  });

  test('accepts a 40-character display name and rejects 41', async ({ freshUser: { api } }) => {
    expect((await api.updateMe({ displayName: 'd'.repeat(40) })).status()).toBe(200);

    const tooLong = await api.updateMe({ displayName: 'd'.repeat(41) });

    expect(tooLong.status()).toBe(422);
    expect((await tooLong.json()).error.field).toBe('displayName');
  });

  test('rejects a display name that is not text', async ({ freshUser: { api } }) => {
    const response = await api.updateMe({ displayName: 42 });

    expect(response.status()).toBe(422);
  });

  test('changes the username with the registration rules', async ({ freshUser: { api } }) => {
    const username = `renamed_${uniqueId()}`;

    expect((await api.updateMe({ username })).status()).toBe(200);
    expect((await api.updateMe({ username: 'ab' })).status()).toBe(422);
    expect((await (await api.me()).json()).user.username).toBe(username);
  });

  test("rejects another user's username regardless of case", async ({ freshUser: { api }, anonApi }) => {
    const other = buildUser();
    await anonApi.register(other);

    const response = await api.updateMe({ username: other.username.toUpperCase() });

    expect(response.status()).toBe(409);
    expect((await response.json()).error.field).toBe('username');
  });

  test('allows changing the case of your own username', async ({ freshUser: { api, user } }) => {
    const response = await api.updateMe({ username: user.username.toUpperCase() });

    expect(response.status()).toBe(200);
    expect((await response.json()).user.username).toBe(user.username.toUpperCase());
  });

  test('ignores fields that are not editable', async ({ freshUser: { api, user } }) => {
    const before = (await (await api.me()).json()).user;

    const response = await api.updateMe({ id: 'forged', email: `forged_${uniqueId()}@example.test` });

    expect(response.status()).toBe(200);
    expect((await response.json()).user).toEqual(before);
    expect(before.email).toBe(user.email);
  });
});
