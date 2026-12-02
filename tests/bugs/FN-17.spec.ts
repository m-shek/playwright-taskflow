import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-17 · boundary values] the dueTo filter includes tasks due on the end date', async ({ detects, freshUser: { api } }) => {
  detects('FN-17');
  const before = await api.task({ title: uniqueTitle('Before'), due: '2030-05-04' });
  const onEnd = await api.task({ title: uniqueTitle('On the end date'), due: '2030-05-05' });
  await api.task({ title: uniqueTitle('After'), due: '2030-05-06' });

  const found = await api.taskPage({ dueTo: '2030-05-05', sort: 'due', order: 'asc' });

  expect(found.tasks.map((t) => t.id), 'FR-11.5: "up to 5 May" includes 5 May').toEqual([before.id, onEnd.id]);
});
