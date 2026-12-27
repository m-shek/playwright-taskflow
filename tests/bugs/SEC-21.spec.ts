import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser } from '../../playwright-utils/test-data';

test('[SEC-21 · A01:2025 · API5:2023 · CWE-285] an editor of a shared task cannot rearrange the owner\'s board', async ({
  detects,
  freshUser: { api: owner },
  request,
}) => {
  detects('SEC-21');
  const first = await owner.task({ title: 'First' });
  const second = await owner.task({ title: 'Second' });
  const editorUser = buildUser();
  const editor = new ApiClient(request);
  await editor.signUp(editorUser);
  expect((await owner.share(second.id, editorUser.username, 'editor')).status()).toBe(201);
  const todo = await owner.column('To do');

  const response = await editor.moveCard(second.id, { columnId: todo.id, index: 0 });

  expect(response.status(), 'FR-26.2: only the owner moves cards').toBe(403);
  expect((await owner.column('To do')).cards.map((c) => c.id), "the owner's order is unchanged").toEqual([first.id, second.id]);
});
