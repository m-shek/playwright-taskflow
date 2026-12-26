import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueId, uniqueTitle } from '../../playwright-utils/test-data';

// FR-11: search, sorting and pagination. Planted-defect detectors for the same
// features live in tests/bugs (SEC-01, SEC-19, FN-01, FN-02, FN-10).

test.describe('Tasks API: list parameters', { tag: ['@FR-11.2', '@FR-11.3'] }, () => {
  test('an empty account gets one empty page with defaults', async ({ freshUser: { api } }) => {
    expect(await api.taskPage()).toEqual({ tasks: [], total: 0, page: 1, pageSize: 20, pages: 1 });
  });

  for (const [name, value, field] of [
    ['page', '0', 'page'],
    ['page', 'abc', 'page'],
    ['page', '-1', 'page'],
    ['pageSize', '0', 'pageSize'],
    ['pageSize', '1.5', 'pageSize'],
    ['sort', 'title', 'sort'],
    ['order', 'up', 'order'],
    ['status', 'archived', 'status'],
  ]) {
    test(`rejects ${name}=${value}`, async ({ freshUser: { api } }) => {
      const response = await api.listTasks({ [name]: value });

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe(field);
    });
  }

  test('a page past the end is empty but keeps the total', async ({ freshUser: { api } }) => {
    await api.task({ title: uniqueTitle() });
    await api.task({ title: uniqueTitle() });

    const page = await api.taskPage({ page: 5, pageSize: 1 });

    expect(page).toMatchObject({ tasks: [], total: 2, page: 5, pageSize: 1, pages: 2 });
  });

  test('order=asc returns the oldest task first', async ({ freshUser: { api } }) => {
    const first = await api.task({ title: uniqueTitle('First') });
    const second = await api.task({ title: uniqueTitle('Second') });

    expect((await api.taskPage({ order: 'asc' })).tasks.map((t) => t.id)).toEqual([first.id, second.id]);
    expect((await api.taskPage({ order: 'desc' })).tasks.map((t) => t.id)).toEqual([second.id, first.id]);
  });
});

test.describe('Tasks API: search', { tag: '@FR-11.1' }, () => {
  test('combines the search text with the status filter', async ({ freshUser: { api } }) => {
    const word = `alpha${uniqueId()}`;
    const open = await api.task({ title: `${word} open` });
    const done = await api.task({ title: `${word} done` });
    await api.task({ title: uniqueTitle('Unrelated') });
    await api.updateTask(done.id, { done: true });

    const result = await api.taskPage({ q: word, status: 'open' });

    expect(result.tasks.map((t) => t.id)).toEqual([open.id]);
    expect(result.total).toBe(1);
  });

  test('treats % and _ as ordinary characters', { tag: '@FR-10.3' }, async ({ freshUser: { api } }) => {
    const percent = await api.task({ title: `100% done ${uniqueId()}` });
    await api.task({ title: `100x done ${uniqueId()}` });
    const underscore = await api.task({ title: `snake_case ${uniqueId()}` });
    await api.task({ title: `snakeXcase ${uniqueId()}` });

    expect((await api.taskPage({ q: '%' })).tasks.map((t) => t.id)).toEqual([percent.id]);
    expect((await api.taskPage({ q: '_' })).tasks.map((t) => t.id)).toEqual([underscore.id]);
  });

  test('a search with no match returns an empty page', async ({ freshUser: { api } }) => {
    await api.task({ title: uniqueTitle() });

    expect(await api.taskPage({ q: `missing-${uniqueId()}` })).toMatchObject({ tasks: [], total: 0, pages: 1 });
  });
});
