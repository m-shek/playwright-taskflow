import { test, expect } from '../../playwright-utils/fixtures';
import { csvRecords } from '../../playwright-utils/csv';
import { uniqueId } from '../../playwright-utils/test-data';

test('[SEC-12 · A05:2025 · CWE-1236] exported cells cannot start a spreadsheet formula', async ({ detects, freshUser: { api } }) => {
  detects('SEC-12');
  const id = uniqueId();
  const dangerous = [
    `=HYPERLINK("http://evil.example/${id}","Open report")`,
    `+SUM(1,1) ${id}`,
    `-2+3 ${id}`,
    `@SUM(1) ${id}`,
  ];
  for (const title of dangerous) await api.task({ title });
  await api.task({ title: `Normal title ${id}`, tags: ['=tag'] });

  const records = csvRecords(await (await api.exportCsv()).text());

  for (const title of dangerous) {
    // OWASP advice: prefix with a single quote so the cell is treated as text.
    expect(records.map((r) => r.title), title).toContain(`'${title}`);
  }
  const normal = records.find((r) => r.title.includes('Normal title'));
  expect(normal?.title, 'ordinary text is not changed').toBe(`Normal title ${id}`);
  expect(normal?.tags, 'tags are cells too').toBe("'=tag");
});
