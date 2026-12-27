import { test, expect } from '../../playwright-utils/fixtures';

test('[FN-26 · client-side check] the API refuses a move into a column at its WIP limit', async ({ detects, freshUser: { api } }) => {
  detects('FN-26');
  const first = await api.task({ title: 'First' });
  const second = await api.task({ title: 'Second' });
  const progress = await api.column('In progress');
  expect((await api.updateColumn(progress.id, { wipLimit: 1 })).status()).toBe(200);
  expect((await api.moveCard(first.id, { columnId: progress.id, index: 0 })).status()).toBe(200);

  const response = await api.moveCard(second.id, { columnId: progress.id, index: 1 });

  expect(response.status(), 'FR-26.3: the limit holds for the API too').toBe(409);
  expect((await api.column('In progress')).cards.map((c) => c.id)).toEqual([first.id]);
});
