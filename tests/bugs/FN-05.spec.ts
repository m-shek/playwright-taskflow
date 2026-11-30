import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-05 · race · API6:2023 · CWE-362] parallel requests cannot pass the 50-task limit', async ({ detects, freshUser: { api } }) => {
  detects('FN-05');
  for (let i = 0; i < 49; i++) await api.task({ title: uniqueTitle(`Filler ${i}`) });

  // Ten requests compete for the last free slot.
  const responses = await Promise.all(Array.from({ length: 10 }, (_, i) => api.createTask({ title: uniqueTitle(`Race ${i}`) })));

  expect(responses.map((r) => r.status()).sort()).toEqual([201, 403, 403, 403, 403, 403, 403, 403, 403, 403]);
  expect((await api.taskPage({ pageSize: 50 })).total, 'FR-18.2: exactly 50 tasks').toBe(50);
});
