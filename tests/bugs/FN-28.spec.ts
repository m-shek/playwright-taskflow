import { test, expect } from '../../playwright-utils/fixtures';

test('[FN-28 · stale derived state] moving a card out of Done clears the task\'s done flag', async ({ detects, freshUser: { api } }) => {
  detects('FN-28');
  const task = await api.task({ title: 'Reopened' });
  const done = await api.column('Done');
  const todo = await api.column('To do');
  expect((await api.moveCard(task.id, { columnId: done.id, index: 0 })).status()).toBe(200);

  const response = await api.moveCard(task.id, { columnId: todo.id, index: 0 });

  expect(response.status()).toBe(200);
  // FR-24.4: a card is in Done if and only if its task is done.
  expect((await response.json()).task.done).toBe(false);
  expect((await (await api.getTask(task.id)).json()).task.done).toBe(false);
});
