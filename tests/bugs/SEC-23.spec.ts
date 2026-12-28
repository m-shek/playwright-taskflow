import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-23 · A01:2025 · API3:2023 · CWE-200] a shared task does not reveal the owner\'s email', async ({
  detects,
  freshUser: owner,
  request,
}) => {
  detects('SEC-23');
  const viewer = buildUser();
  const viewerApi = new ApiClient(request);
  await viewerApi.signUp(viewer);
  const task = await owner.api.task({ title: uniqueTitle('Shared') });
  expect((await owner.api.share(task.id, viewer.username, 'viewer')).status()).toBe(201);

  // FR-14.5: what the viewer receives about the task carries no email of anyone else.
  for (const response of [await viewerApi.sharedTasks(), await viewerApi.getTask(task.id), await viewerApi.comments(task.id)]) {
    expect(response.status(), response.url()).toBe(200);
    expect(await response.text(), response.url()).not.toContain(owner.user.email);
  }
});
