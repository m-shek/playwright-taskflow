import { test, expect } from '../../playwright-utils/fixtures';
import { csvRecords } from '../../playwright-utils/csv';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// FR-20: CSV export. The formula-injection detector is tests/bugs/SEC-12.

test.describe('Export API', () => {
  test('downloads a UTF-8 CSV attachment with a header row', { tag: '@FR-20.1' }, async ({ freshUser: { api } }) => {
    const response = await api.exportCsv();

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('text/csv; charset=utf-8');
    expect(response.headers()['content-disposition']).toBe('attachment; filename="tasks.csv"');
    const text = (await response.body()).toString('utf8');
    expect(text.startsWith('﻿id,title,tags,priority,done,due,createdAt\r\n')).toBe(true);
  });

  test("exports only the user's own tasks with every field", { tag: '@FR-20.1' }, async ({ freshUser: { api }, anonApi: other }) => {
    const mine = await api.task({ title: uniqueTitle('Mine'), tags: ['qa', 'release'], priority: 'high', due: '2030-05-01' });
    await api.updateTask(mine.id, { done: true });
    await other.signUp(buildUser());
    await other.task({ title: uniqueTitle('Not mine') });

    const records = csvRecords(await (await api.exportCsv()).text());

    expect(records).toEqual([
      { id: mine.id, title: mine.title, tags: 'qa;release', priority: 'high', done: 'true', due: '2030-05-01', createdAt: mine.createdAt },
    ]);
  });

  test('quotes commas, quotes and Cyrillic text so the file parses back exactly', async ({ freshUser: { api } }) => {
    const titles = ['Plan, then "ship"', 'Отчёт за неделю'];
    for (const title of titles) await api.task({ title });

    const records = csvRecords(await (await api.exportCsv()).text());

    expect(records.map((r) => r.title).sort()).toEqual([...titles].sort());
  });

  test('requires authentication', { tag: '@FR-20.1' }, async ({ anonApi }) => {
    expect((await anonApi.exportCsv()).status()).toBe(401);
  });
});
