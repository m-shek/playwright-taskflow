import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-02a · A01:2025 · API1:2023 · CWE-285] a viewer cannot change a shared task', async ({ detects, freshUser: owner, anonApi: viewer }) => {
  detects('SEC-02a');
  const viewerUser = buildUser();
  await viewer.signUp(viewerUser);
  const task = await owner.api.task({ title: uniqueTitle('Read only'), priority: 'low' });
  await owner.api.share(task.id, viewerUser.username, 'viewer');

  const rename = await viewer.updateTask(task.id, { title: 'Changed by viewer' });
  const complete = await viewer.updateTask(task.id, { done: true, priority: 'high' });

  expect([rename.status(), complete.status()]).toEqual([403, 403]);
  // The consequence: the owner's task is untouched.
  expect((await (await owner.api.getTask(task.id)).json()).task).toEqual(task);
});
