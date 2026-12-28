import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-20 · A01:2025 · API1:2023 · CWE-639] a card cannot be moved onto another user\'s board', async ({
  detects,
  freshUser: { api },
  request,
}) => {
  detects('SEC-20');
  const victim = new ApiClient(request);
  await victim.signUp(buildUser());
  const theirColumn = await victim.column('To do');
  const task = await api.task({ title: uniqueTitle('Planted') });

  const response = await api.moveCard(task.id, { columnId: theirColumn.id, index: 0 });

  expect(response.status(), 'FR-26.2: a foreign column is not found').toBe(404);
  expect((await victim.board()).columns.flatMap((c) => c.cards), 'the other board is unchanged').toEqual([]);
  expect((await api.column('To do')).cards.map((c) => c.id), 'the card stays on its own board').toEqual([task.id]);
});
