import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueId } from '../../playwright-utils/test-data';

test('[FN-10 · FR-11.1] search ignores letter case and also matches tags', async ({ detects, freshUser: { api } }) => {
  detects('FN-10');
  const id = uniqueId();
  const byTitle = await api.task({ title: `Release notes ${id}` });
  const byTag = await api.task({ title: `Changelog ${id}`, tags: ['release'] });
  const cyrillic = await api.task({ title: `Отчёт за неделю ${id}` });
  await api.task({ title: `Unrelated ${id}` });

  const latin = await api.taskPage({ q: 'RELEASE' });
  const russian = await api.taskPage({ q: 'ОТЧЁТ' });

  expect(new Set(latin.tasks.map((t) => t.id))).toEqual(new Set([byTitle.id, byTag.id]));
  expect(russian.tasks.map((t) => t.id)).toEqual([cyrillic.id]);
});
