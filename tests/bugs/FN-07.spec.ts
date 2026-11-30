import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-07 · lost update · CWE-362] a change based on an old version is refused, not applied', async ({
  detects,
  freshUser: { api },
  request,
}) => {
  detects('FN-07');
  const task = await api.task({ title: uniqueTitle('Original') });
  const patch = (data: object, version: number) =>
    request.patch(`/api/tasks/${task.id}`, {
      data,
      headers: { Authorization: `Bearer ${api.authToken}`, 'If-Match': `"${version}"` },
    });
  // Two editors opened version 1. The first saves.
  expect((await patch({ title: 'First editor' }, task.version)).status()).toBe(200);

  // The second still holds version 1.
  const stale = await patch({ title: 'Second editor' }, task.version);

  expect(stale.status(), 'FR-18.3: an outdated version gets 409').toBe(409);
  expect((await (await api.getTask(task.id)).json()).task.title).toBe('First editor');
});
