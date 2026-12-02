import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Real case: naive-ui #5281 (2023) — table sorting broke on rows with an empty (null) value.

test('[FN-13 · empty values] sorting by due date puts tasks without a date last', async ({ detects, freshUser: { api } }) => {
  detects('FN-13');
  const undated = await api.task({ title: uniqueTitle('No date') });
  const later = await api.task({ title: uniqueTitle('Later'), due: '2030-02-01' });
  const sooner = await api.task({ title: uniqueTitle('Sooner'), due: '2030-01-01' });

  const asc = await api.taskPage({ sort: 'due', order: 'asc' });

  expect(asc.tasks.map((t) => t.id), 'FR-11.2: undated tasks go last in either direction').toEqual([
    sooner.id,
    later.id,
    undated.id,
  ]);
});
