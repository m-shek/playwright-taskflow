import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Common class: a slow request and an impatient user (double click, Enter pressed twice).

test('[FN-11 · double submit] a double click on "Add task" creates one task', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-11');
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const add = page.getByRole('button', { name: 'Add task' });
  await expect(add).toBeEnabled();

  // A slow network keeps the first request open while the second click lands.
  const creates: Promise<unknown>[] = [];
  await page.route('**/api/tasks', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const done = new Promise((r) => setTimeout(r, 500)).then(() => route.continue());
    creates.push(done);
    await done;
  });
  const title = uniqueTitle('Pay rent');
  await page.getByLabel('Title', { exact: true }).fill(title);
  await add.dblclick();
  await expect(page.getByRole('link', { name: title }).first()).toBeVisible();
  await Promise.all(creates);

  const found = (await api.taskPage({ q: title })).tasks.filter((t) => t.title === title);
  expect(found, 'FR-3.14: one submit, one task').toHaveLength(1);
  await expect(add, 'the button is usable again after the request').toBeEnabled();
});
