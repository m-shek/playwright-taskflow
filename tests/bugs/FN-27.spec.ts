import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-27 · data loss] deleting a column that holds cards is refused and keeps the tasks', async ({ detects, freshUser: { api } }) => {
  detects('FN-27');
  const task = await api.task({ title: uniqueTitle('Quarterly report') });
  const progress = await api.column('In progress');
  expect((await api.moveCard(task.id, { columnId: progress.id, index: 0 })).status()).toBe(200);

  const response = await api.deleteColumn(progress.id);

  expect(response.status(), 'FR-25.3: a column with cards cannot be deleted').toBe(409);
  expect((await api.getTask(task.id)).status(), 'the task still exists').toBe(200);
  expect((await api.column('In progress')).cards.map((c) => c.id)).toEqual([task.id]);
});
