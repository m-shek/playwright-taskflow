import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-08 · A06:2025 · CWE-434] an HTML file cannot be attached to a task', async ({ detects, freshUser: { api } }) => {
  detects('SEC-08');
  const task = await api.task({ title: uniqueTitle('Attachments') });

  // Opened inline from the app's origin, this page would run script with the victim's session.
  const response = await api.upload(task.id, 'invoice.html', '<!doctype html><script>fetch("/api/me")</script>', 'text/html');

  expect(response.status(), 'only png, jpg, pdf and txt are allowed (FR-16.1)').toBe(422);
  expect((await (await api.attachments(task.id)).json()).attachments).toEqual([]);
});
