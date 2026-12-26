import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueId, uniqueTitle } from '../../playwright-utils/test-data';

// Cases found by the code coverage report (npm run test:coverage): branches of the secure server
// that no test reached before. Each test names the requirement it holds the server to.

test.describe('Simultaneous requests for one name', () => {
  test('two sign-ups with one email at once: one account, the other gets 409', { tag: '@FR-1.5' }, async ({ request }) => {
    const first = buildUser();
    const second = buildUser({ email: first.email.toUpperCase(), password: `Other-${uniqueId()}` });
    const client = new ApiClient(request);

    const statuses = (await Promise.all([client.register(first), client.register(second)])).map((r) => r.status());

    expect(statuses.sort()).toEqual([201, 409]);
    const logins = [await client.login(first.email, first.password), await client.login(first.email, second.password)];
    expect(logins.filter((r) => r.ok()), 'exactly one of the two passwords opens the account').toHaveLength(1);
  });

  test('two sign-ups with one username at once: one account, the other gets 409', { tag: '@FR-1.5' }, async ({ request }) => {
    const first = buildUser();
    const second = buildUser({ username: first.username.toUpperCase() });
    const client = new ApiClient(request);

    const responses = await Promise.all([client.register(first), client.register(second)]);

    expect(responses.map((r) => r.status()).sort()).toEqual([201, 409]);
    const refused = responses.find((r) => r.status() === 409)!;
    expect((await refused.json()).error).toMatchObject({ message: 'Username is already taken', field: 'username' });
  });

  test('two users claim one free username at once: one gets it, the other 409', { tag: '@FR-13.1' }, async ({ request }) => {
    const alice = new ApiClient(request);
    const bob = new ApiClient(request);
    await alice.signUp(buildUser());
    await bob.signUp(buildUser());
    const wanted = `name_${uniqueId()}`;

    const responses = await Promise.all([alice.updateMe({ username: wanted }), bob.updateMe({ username: wanted })]);

    expect(responses.map((r) => r.status()).sort()).toEqual([200, 409]);
    const names = [(await (await alice.me()).json()).user.username, (await (await bob.me()).json()).user.username];
    expect(names.filter((name) => name === wanted)).toHaveLength(1);
  });
});

test.describe('Avatar host name (FR-13.3)', () => {
  test('a host that does not resolve is a validation error, not a server error', { tag: '@FR-13.3' }, async ({ freshUser: { api } }) => {
    // .invalid is reserved (RFC 2606): it never resolves, with or without a network.
    const response = await api.setAvatar(`http://taskflow-${uniqueId()}.invalid/photo.png`);

    expect(response.status()).toBe(422);
    expect((await response.json()).error).toEqual({ message: 'Avatar host could not be resolved', field: 'url' });
  });
});

test.describe('Unsupported methods on task sub-resources', () => {
  test('return 404 and change nothing on shares, comments and attachments', { tag: ['@FR-14.2', '@FR-15.3', '@FR-16.1'] }, async ({
    freshUser: { api },
    request,
  }) => {
    const friend = buildUser();
    await new ApiClient(request).signUp(friend);
    const task = await api.task({ title: uniqueTitle('Sub-resources') });
    expect((await api.share(task.id, friend.username, 'viewer')).status()).toBe(201);
    const comment = (await (await api.addComment(task.id, 'Stays')).json()).comment;
    const file = await api.attachment(task.id, 'notes.txt', 'Stays');
    const before = await Promise.all([api.shares(task.id), api.comments(task.id), api.attachments(task.id)].map(async (r) => (await r).json()));

    const base = `/api/tasks/${task.id}`;
    const headers = { Authorization: `Bearer ${api.authToken}` };
    const attempts = [
      request.put(`${base}/shares`, { headers, data: { username: friend.username, role: 'editor' } }),
      request.delete(`${base}/shares`, { headers }),
      request.patch(`${base}/comments/${comment.id}`, { headers, data: { text: 'Changed' } }),
      request.delete(`${base}/comments`, { headers }),
      request.put(`${base}/attachments/${file.id}`, { headers, data: 'Changed' }),
      request.delete(`${base}/attachments`, { headers }),
    ];
    for (const response of await Promise.all(attempts)) {
      expect(response.status(), response.url()).toBe(404);
      expect(await response.json()).toEqual({ error: { message: 'Not found' } });
    }

    const after = await Promise.all([api.shares(task.id), api.comments(task.id), api.attachments(task.id)].map(async (r) => (await r).json()));
    expect(after).toEqual(before);
  });
});

test.describe('Identifiers (FR-4.4)', () => {
  test('task ids are random UUIDs, not a sequence', { tag: '@FR-4.4' }, async ({ freshUser: { api } }) => {
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push((await api.task({ title: uniqueTitle('Id') })).id);

    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set(ids).size).toBe(3);
  });

  test('each sign-in gets its own session token', { tag: '@FR-4.4' }, async ({ request }) => {
    const user = buildUser();
    const client = new ApiClient(request);
    const first = await client.signUp(user);
    const logins = await Promise.all([client.login(user.email, user.password), client.login(user.email, user.password)]);
    const tokens = [first, ...(await Promise.all(logins.map(async (r) => (await r.json()).token)))];

    expect(new Set(tokens).size).toBe(3);
  });
});
