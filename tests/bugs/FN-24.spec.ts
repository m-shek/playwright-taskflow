import { test, expect } from '../../playwright-utils/fixtures';

test('[FN-24 · race] simultaneous moves into one column give every card its own position', async ({ detects, freshUser: { api } }) => {
  detects('FN-24');
  const tasks = [];
  for (const title of ['A', 'B', 'C']) tasks.push(await api.task({ title }));
  const progress = await api.column('In progress');

  // Three tabs drop a card at the end of "In progress" at the same moment.
  const responses = await Promise.all(tasks.map((task) => api.moveCard(task.id, { columnId: progress.id, index: 0 })));
  for (const response of responses) expect(response.status()).toBe(200);

  const positions = (await api.column('In progress')).cards.map((c) => c.position);
  expect(positions, 'FR-24.3: 0, 1, 2 without repeats').toEqual([0, 1, 2]);
});
