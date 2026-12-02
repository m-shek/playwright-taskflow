import { test, expect } from '../../playwright-utils/fixtures';
import { csvRecords } from '../../playwright-utils/csv';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-16 · empty values] a task without a due date exports an empty due cell', async ({ detects, freshUser: { api } }) => {
  detects('FN-16');
  const undated = await api.task({ title: uniqueTitle('No date') });
  const dated = await api.task({ title: uniqueTitle('Dated'), due: '2030-05-01' });

  const records = csvRecords(await (await api.exportCsv()).text());
  const due = (id: string) => records.find((r) => r.id === id)?.due;

  expect(due(dated.id)).toBe('2030-05-01');
  expect(due(undated.id), 'FR-20.3: no date is an empty cell, not the word "null"').toBe('');
});
