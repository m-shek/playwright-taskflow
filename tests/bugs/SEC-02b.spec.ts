import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-02b · A01:2025 · API1:2023 · CWE-639] revoked access stops working immediately', async ({ detects, freshUser: owner, anonApi: former }) => {
  detects('SEC-02b');
  const formerUser = buildUser();
  await former.signUp(formerUser);
  const task = await owner.api.task({ title: uniqueTitle('Was shared') });
  await owner.api.share(task.id, formerUser.username, 'editor');
  // Use the access once, as a real collaborator would, before it is revoked.
  expect((await former.getTask(task.id)).status()).toBe(200);
  await owner.api.addComment(task.id, 'Confidential after revocation');

  expect((await owner.api.revoke(task.id, await former.myId())).status()).toBe(204);

  expect((await former.getTask(task.id)).status(), 'read the task').toBe(404);
  expect((await former.comments(task.id)).status(), 'read the comments').toBe(404);
  expect((await former.updateTask(task.id, { title: 'Still editing' })).status(), 'edit the task').toBe(404);
  expect((await (await owner.api.getTask(task.id)).json()).task.title).toBe(task.title);
});
