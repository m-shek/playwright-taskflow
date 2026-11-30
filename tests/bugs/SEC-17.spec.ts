import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-17 · A01:2025 · API9:2023 · CWE-862] the retired v0 API is gone and serves no one else’s task', async ({
  detects,
  freshUser: { api: owner },
  request,
}) => {
  detects('SEC-17');
  const task = await owner.task({ title: uniqueTitle('Private plans') });
  const stranger = new ApiClient(request);
  await stranger.signUp(buildUser());

  const response = await request.get(`/api/v0/tasks/${task.id}`, { headers: { Authorization: `Bearer ${stranger.authToken}` } });

  // FR-23.1: 410 Gone for everyone, and certainly not the owner's data.
  expect(await response.text()).not.toContain(task.title);
  expect(response.status()).toBe(410);
});
