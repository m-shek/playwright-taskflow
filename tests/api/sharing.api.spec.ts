import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle, type NewUser } from '../../playwright-utils/test-data';

// FR-14: sharing a task with viewer or editor access.
// Detectors for planted access defects: tests/bugs/SEC-02a, SEC-02b.

async function anotherUser(request: ConstructorParameters<typeof ApiClient>[0]): Promise<{ user: NewUser; api: ApiClient }> {
  const user = buildUser();
  const api = new ApiClient(request);
  await api.signUp(user);
  return { user, api };
}

test.describe('Sharing API', () => {
  test('a viewer reads the task and finds it under shared tasks, not in own list', { tag: ['@FR-14.1', '@FR-14.4'] }, async ({ freshUser: owner, request }) => {
    const viewer = await anotherUser(request);
    const task = await owner.api.task({ title: uniqueTitle('Shared') });

    const share = await owner.api.share(task.id, viewer.user.username, 'viewer');

    expect(share.status()).toBe(201);
    expect((await share.json()).share).toEqual({ userId: await viewer.api.myId(), username: viewer.user.username, role: 'viewer' });
    const read = await viewer.api.getTask(task.id);
    expect(read.status()).toBe(200);
    expect(await read.json()).toEqual({ task, access: 'viewer' });
    const { tasks } = await (await viewer.api.sharedTasks()).json();
    expect(tasks).toEqual([{ ...task, access: 'viewer', owner: { username: owner.user.username } }]);
    expect((await viewer.api.taskPage()).tasks).toEqual([]);
  });

  test('an editor changes the task but cannot delete it or manage access', { tag: ['@FR-14.1', '@FR-14.2'] }, async ({ freshUser: owner, request }) => {
    const editor = await anotherUser(request);
    const third = await anotherUser(request);
    const task = await owner.api.task({ title: uniqueTitle('Editable') });
    await owner.api.share(task.id, editor.user.username, 'editor');

    const update = await editor.api.updateTask(task.id, { done: true, priority: 'high' });

    expect(update.status()).toBe(200);
    expect((await (await owner.api.getTask(task.id)).json()).task).toMatchObject({ done: true, priority: 'high' });
    expect((await editor.api.deleteTask(task.id)).status()).toBe(403);
    expect((await editor.api.share(task.id, third.user.username, 'viewer')).status()).toBe(403);
    expect((await editor.api.shares(task.id)).status()).toBe(403);
    expect((await owner.api.getTask(task.id)).status()).toBe(200);
  });

  test('sharing again changes the role at once', async ({ freshUser: owner, request }) => {
    const user = await anotherUser(request);
    const task = await owner.api.task({ title: uniqueTitle('Upgrade') });
    await owner.api.share(task.id, user.user.username, 'viewer');
    expect((await user.api.updateTask(task.id, { done: true })).status()).toBe(403);

    const upgrade = await owner.api.share(task.id, user.user.username, 'editor');

    expect(upgrade.status()).toBe(200);
    expect((await user.api.updateTask(task.id, { done: true })).status()).toBe(200);
    expect((await (await owner.api.shares(task.id)).json()).shares).toEqual([
      { userId: await user.api.myId(), username: user.user.username, role: 'editor' },
    ]);
  });

  test('the owner revokes access and the task disappears for the other user', { tag: '@FR-14.3' }, async ({ freshUser: owner, request }) => {
    const user = await anotherUser(request);
    const task = await owner.api.task({ title: uniqueTitle('Revoked') });
    await owner.api.share(task.id, user.user.username, 'viewer');

    expect((await owner.api.revoke(task.id, await user.api.myId())).status()).toBe(204);

    expect((await user.api.getTask(task.id)).status()).toBe(404);
    expect((await (await user.api.sharedTasks()).json()).tasks).toEqual([]);
  });

  test('deleting a task removes it from shared lists', async ({ freshUser: owner, request }) => {
    const user = await anotherUser(request);
    const task = await owner.api.task({ title: uniqueTitle('Gone') });
    await owner.api.share(task.id, user.user.username, 'editor');
    await user.api.getTask(task.id);

    await owner.api.deleteTask(task.id);

    expect((await user.api.getTask(task.id)).status()).toBe(404);
    expect((await (await user.api.sharedTasks()).json()).tasks).toEqual([]);
  });

  test.describe('validation', () => {
    test('rejects an unknown username, an invalid role and the owner themselves', async ({ freshUser: owner, request }) => {
      const user = await anotherUser(request);
      const task = await owner.api.task({ title: uniqueTitle() });

      const unknown = await owner.api.share(task.id, `nobody_${Date.now()}`, 'viewer');
      const badRole = await owner.api.share(task.id, user.user.username, 'admin');
      const self = await owner.api.share(task.id, owner.user.username, 'viewer');

      expect([unknown.status(), (await unknown.json()).error.field]).toEqual([404, 'username']);
      expect([badRole.status(), (await badRole.json()).error.field]).toEqual([422, 'role']);
      expect([self.status(), (await self.json()).error.field]).toEqual([422, 'username']);
      expect((await (await owner.api.shares(task.id)).json()).shares).toEqual([]);
    });

    test('matches the username without regard to case', async ({ freshUser: owner, request }) => {
      const user = await anotherUser(request);
      const task = await owner.api.task({ title: uniqueTitle() });

      expect((await owner.api.share(task.id, user.user.username.toUpperCase(), 'viewer')).status()).toBe(201);
      expect((await user.api.getTask(task.id)).status()).toBe(200);
    });

    test("a stranger cannot see or manage another user's sharing", { tag: '@FR-14.2' }, async ({ freshUser: owner, request }) => {
      const stranger = await anotherUser(request);
      const task = await owner.api.task({ title: uniqueTitle() });

      expect((await stranger.api.shares(task.id)).status()).toBe(404);
      expect((await stranger.api.share(task.id, stranger.user.username, 'editor')).status()).toBe(404);
      expect((await stranger.api.getTask(task.id)).status()).toBe(404);
    });

    test('revoking a share that does not exist returns 404', async ({ freshUser: owner, request }) => {
      const user = await anotherUser(request);
      const task = await owner.api.task({ title: uniqueTitle() });

      expect((await owner.api.revoke(task.id, await user.api.myId())).status()).toBe(404);
    });
  });
});

test('people a task is shared with never receive another user\'s email (FR-14.5)', { tag: '@FR-14.5' }, async ({ freshUser: owner, request }) => {
  const editor = await anotherUser(request);
  const viewer = await anotherUser(request);
  const task = await owner.api.task({ title: uniqueTitle('Team task') });
  expect((await owner.api.share(task.id, editor.user.username, 'editor')).status()).toBe(201);
  expect((await owner.api.share(task.id, viewer.user.username, 'viewer')).status()).toBe(201);
  expect((await editor.api.addComment(task.id, 'Editor was here')).status()).toBe(201);
  expect((await owner.api.addComment(task.id, 'Owner was here')).status()).toBe(201);

  for (const [name, reader] of [['editor', editor], ['viewer', viewer]] as const) {
    const others = [owner, editor, viewer].filter((p) => p !== reader).map((p) => p.user.email);
    for (const response of [await reader.api.sharedTasks(), await reader.api.getTask(task.id), await reader.api.comments(task.id)]) {
      expect(response.status(), `${name}: ${response.url()}`).toBe(200);
      const text = await response.text();
      for (const email of others) expect(text, `${name}: ${response.url()}`).not.toContain(email);
    }
  }
  const { tasks } = await (await viewer.api.sharedTasks()).json();
  expect(tasks[0].owner).toEqual({ username: owner.user.username });
});
