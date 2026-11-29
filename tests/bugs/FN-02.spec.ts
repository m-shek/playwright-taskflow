import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-02 · comparison logic] sorting by priority follows high > medium > low', async ({ detects, freshUser: { api } }) => {
  detects('FN-02');
  const low = await api.task({ title: uniqueTitle('Low'), priority: 'low' });
  const high = await api.task({ title: uniqueTitle('High'), priority: 'high' });
  const medium = await api.task({ title: uniqueTitle('Medium'), priority: 'medium' });

  const desc = await api.taskPage({ sort: 'priority', order: 'desc' });
  const asc = await api.taskPage({ sort: 'priority', order: 'asc' });

  expect(desc.tasks.map((t) => t.id)).toEqual([high.id, medium.id, low.id]);
  expect(asc.tasks.map((t) => t.id)).toEqual([low.id, medium.id, high.id]);
});
