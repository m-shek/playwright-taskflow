import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test.describe('Tasks API: CRUD', () => {
  test('creates a task with defaults and normalised tags', { tag: ['@FR-3.1', '@FR-3.3', '@FR-3.5', '@FR-3.6'] }, async ({ freshUser: { api } }) => {
    const title = uniqueTitle();

    const response = await api.createTask({ title: `  ${title}  `, tags: [' Work ', 'urgent'] });

    expect(response.status()).toBe(201);
    expect((await response.json()).task).toMatchObject({
      title,
      tags: ['work', 'urgent'],
      priority: 'medium',
      done: false,
    });
  });

  test('lists only open or only done tasks by status', { tag: '@FR-3.8' }, async ({ freshUser: { api } }) => {
    const open = await api.task({ title: uniqueTitle('Open') });
    const done = await api.task({ title: uniqueTitle('Done') });
    await api.updateTask(done.id, { done: true });

    const openIds = (await (await api.listTasks('open')).json()).tasks.map((t: { id: string }) => t.id);
    const doneIds = (await (await api.listTasks('done')).json()).tasks.map((t: { id: string }) => t.id);

    expect(openIds).toEqual([open.id]);
    expect(doneIds).toEqual([done.id]);
  });

  test('updates title and completion state', { tag: ['@FR-3.9', '@FR-3.10'] }, async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle() });
    const newTitle = uniqueTitle('Renamed');

    const response = await api.updateTask(task.id, { title: newTitle, done: true });

    expect(response.status()).toBe(200);
    expect((await response.json()).task).toMatchObject({ id: task.id, title: newTitle, done: true });
    const saved = await api.getTask(task.id);
    expect(saved.status()).toBe(200);
    expect((await saved.json()).task).toEqual({ ...task, title: newTitle, done: true, version: task.version + 1 });
  });

  test('deletes a task', { tag: '@FR-3.11' }, async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle() });

    expect((await api.deleteTask(task.id)).status()).toBe(204);

    expect((await api.getTask(task.id)).status()).toBe(404);
  });

  test('lists newest tasks first, including filtered lists', { tag: '@FR-3.7' }, async ({ freshUser: { api } }) => {
    const first = await api.task({ title: uniqueTitle('First') });
    const second = await api.task({ title: uniqueTitle('Second') });
    const third = await api.task({ title: uniqueTitle('Third') });

    for (const status of [undefined, 'open'] as const) {
      const response = await api.listTasks(status);
      expect(response.status()).toBe(200);
      expect((await response.json()).tasks).toEqual([third, second, first]);
    }
    for (const task of [first, second, third]) {
      expect((await api.updateTask(task.id, { done: true })).status()).toBe(200);
    }

    const done = await api.listTasks('done');
    expect(done.status()).toBe(200);
    expect((await done.json()).tasks).toEqual(
      [third, second, first].map((task) => ({ ...task, done: true, version: task.version + 1 })),
    );
  });
});

test.describe('Tasks API: validation', () => {
  const invalidInputs = [
    { name: 'missing title', data: {}, field: 'title' },
    { name: 'whitespace-only title', data: { title: '   ' }, field: 'title' },
    { name: 'title of 101 characters', data: { title: 't'.repeat(101) }, field: 'title' },
    { name: 'duplicate tags', data: { title: 'x', tags: ['qa', 'QA'] }, field: 'tags' },
    { name: 'six tags', data: { title: 'x', tags: ['a', 'b', 'c', 'd', 'e', 'f'] }, field: 'tags' },
    { name: 'tag of 21 characters', data: { title: 'x', tags: ['t'.repeat(21)] }, field: 'tags' },
    { name: 'tags as a string', data: { title: 'x', tags: 'qa' }, field: 'tags' },
    { name: 'unknown priority', data: { title: 'x', priority: 'urgent' }, field: 'priority' },
  ];

  const requirementOf = (name: string, field: string) =>
    name === 'duplicate tags' ? '@FR-3.4' : ({ title: '@FR-3.2', tags: '@FR-3.3', priority: '@FR-3.5' } as Record<string, string>)[field];

  for (const { name, data, field } of invalidInputs) {
    test(`rejects ${name}`, { tag: requirementOf(name, field) }, async ({ freshUser: { api } }) => {
      const response = await api.createTask(data);

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe(field);
    });
  }

  test('accepts the boundary values: 100-character title and five tags', { tag: ['@FR-3.2', '@FR-3.3'] }, async ({
    freshUser: { api },
  }) => {
    const response = await api.createTask({
      title: 't'.repeat(100),
      tags: ['a', 'b', 'c', 'd', 'e'],
    });

    expect(response.status()).toBe(201);
    expect((await response.json()).task).toMatchObject({
      title: 't'.repeat(100), tags: ['a', 'b', 'c', 'd', 'e'],
    });
  });

  test('rejects a non-boolean done flag on update', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle() });

    const response = await api.updateTask(task.id, { done: 'yes' });

    expect(response.status()).toBe(422);
    expect((await response.json()).error.field).toBe('done');
    expect((await (await api.getTask(task.id)).json()).task).toEqual(task);
  });
});

test.describe('Tasks API: PATCH validation and persistence', { tag: '@FR-3.10' }, () => {
  for (const { name, data, field } of [
    { name: 'empty title', data: { title: '' }, field: 'title' },
    { name: 'whitespace title', data: { title: ' \t ' }, field: 'title' },
    { name: '101-character title', data: { title: 't'.repeat(101) }, field: 'title' },
    { name: 'duplicate normalised tags', data: { tags: [' QA ', 'qa'] }, field: 'tags' },
    { name: 'six tags', data: { tags: ['a', 'b', 'c', 'd', 'e', 'f'] }, field: 'tags' },
    { name: '21-character tag', data: { tags: ['t'.repeat(21)] }, field: 'tags' },
    { name: 'tags as a string', data: { tags: 'qa' }, field: 'tags' },
    { name: 'non-string tag', data: { tags: ['qa', 1] }, field: 'tags' },
    { name: 'unknown priority', data: { priority: 'urgent' }, field: 'priority' },
  ]) {
    test(`rejects ${name} without changing any fields`, async ({ freshUser: { api } }) => {
      const task = await api.task({ title: uniqueTitle(), tags: ['original'], priority: 'high' });

      // A valid field alongside the invalid field must not be partially saved.
      const response = await api.updateTask(task.id, { done: true, ...data });

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe(field);
      const saved = await api.getTask(task.id);
      expect(saved.status()).toBe(200);
      expect((await saved.json()).task).toEqual(task);
    });
  }

  test('accepts PATCH boundaries and preserves omitted fields', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle(), priority: 'high' });
    const changes = { title: 't'.repeat(100), tags: ['t'.repeat(20), 'b', 'c', 'd', 'e'] };

    const response = await api.updateTask(task.id, changes);

    expect(response.status()).toBe(200);
    expect((await response.json()).task).toEqual({ ...task, ...changes, version: task.version + 1 });
    expect((await (await api.getTask(task.id)).json()).task).toEqual({ ...task, ...changes, version: task.version + 1 });
  });

  test('normalises updated title and tags, then clears tags', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle(), tags: ['old'], priority: 'low' });
    const title = uniqueTitle('Renamed');

    const response = await api.updateTask(task.id, { title: ` ${title} `, tags: [' QA ', '', 'Work', ' '] });

    const expected = { ...task, title, tags: ['qa', 'work'], version: task.version + 1 };
    expect(response.status()).toBe(200);
    expect((await response.json()).task).toEqual(expected);
    expect((await (await api.getTask(task.id)).json()).task).toEqual(expected);

    const cleared = await api.updateTask(task.id, { tags: [] });
    expect(cleared.status()).toBe(200);
    const clearedTask = { ...expected, tags: [], version: expected.version + 1 };
    expect((await cleared.json()).task).toEqual(clearedTask);
    expect((await (await api.getTask(task.id)).json()).task).toEqual(clearedTask);
  });

  test('an empty PATCH leaves the task and its version unchanged', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle(), tags: ['qa'], priority: 'high' });

    const response = await api.updateTask(task.id, {});

    expect(response.status()).toBe(200);
    expect((await response.json()).task).toEqual(task);
    expect((await (await api.getTask(task.id)).json()).task).toEqual(task);
  });
});

test.describe('Tasks API: authentication and access control', () => {
  test('requires a token for every task endpoint', { tag: '@FR-4.1' }, async ({ anonApi }) => {
    const responses = await Promise.all([
      anonApi.listTasks(),
      anonApi.createTask({ title: 'x' }),
      anonApi.getTask('any-id'),
      anonApi.updateTask('any-id', { done: true }),
      anonApi.deleteTask('any-id'),
    ]);

    expect(responses.map((r) => r.status())).toEqual([401, 401, 401, 401, 401]);
  });

  test('rejects a forged token', { tag: '@FR-4.1' }, async ({ request }) => {
    const response = await request.get('/api/tasks', {
      headers: { Authorization: `Bearer ${'0'.repeat(48)}` },
    });

    expect(response.status()).toBe(401);
  });

  // IDOR check: user B knows the ID of user A's task.
  test("hides another user's task as not found for read, update and delete", { tag: ['@FR-4.2', '@FR-4.3'] }, async ({
    freshUser: owner,
    anonApi: intruder,
  }) => {
    const task = await owner.api.task({ title: uniqueTitle('Private') });
    await intruder.signUp(buildUser());

    const read = await intruder.getTask(task.id);
    const update = await intruder.updateTask(task.id, { title: 'Hijacked' });
    const remove = await intruder.deleteTask(task.id);
    const list = await (await intruder.listTasks()).json();

    expect([read.status(), update.status(), remove.status()]).toEqual([404, 404, 404]);
    expect(list.tasks).toEqual([]);
    const ownerView = await (await owner.api.getTask(task.id)).json();
    expect(ownerView.task.title).toBe(task.title);
  });
});
