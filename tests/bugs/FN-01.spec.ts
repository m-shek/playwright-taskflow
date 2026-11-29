import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-01 · boundary values] walking all pages returns every task exactly once', async ({ detects, freshUser: { api } }) => {
  detects('FN-01');
  const created = [];
  for (let i = 0; i < 21; i++) created.push(await api.task({ title: uniqueTitle(`Item ${i}`) }));

  const first = await api.taskPage({ pageSize: 10 });
  expect(first).toMatchObject({ total: 21, pages: 3 });

  const seen: string[] = [];
  for (let page = 1; page <= first.pages; page++) {
    seen.push(...(await api.taskPage({ page, pageSize: 10 })).tasks.map((t) => t.id));
  }
  expect(seen).toHaveLength(21);
  expect(new Set(seen)).toEqual(new Set(created.map((t) => t.id)));
});
