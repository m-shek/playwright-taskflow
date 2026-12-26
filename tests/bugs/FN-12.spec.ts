import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Real case: htmx #2462 (2024) — after Back, the form came back with its checkboxes reset.

test('[FN-12 · lost input] a half-filled new task survives opening another task and coming Back', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-12');
  const existing = await api.task({ title: uniqueTitle('Existing') });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  // The page script attaches the draft handlers after a few requests (markReady() comes later still).
  // On a loaded machine the typing and the click could otherwise finish before that, and the test
  // would measure that race instead of what Back does to the form.
  await expect(page.getByRole('button', { name: 'Add task' })).toBeEnabled();

  // The user starts a task, then checks another one before finishing it.
  await page.getByLabel('Title', { exact: true }).fill('Call the bank about the card');
  await page.getByLabel('Tags', { exact: true }).fill('finance, phone');
  await page.getByLabel('Priority', { exact: true }).selectOption('high');
  await page.getByLabel('Due date', { exact: true }).fill('2030-03-15');
  await page.getByRole('link', { name: existing.title }).click();
  await expect(page.getByRole('heading', { name: existing.title })).toBeVisible();
  await page.goBack();

  await expect(page.getByRole('link', { name: existing.title })).toBeVisible();
  await expect(page.getByLabel('Title', { exact: true }), 'UI-13: the typed title is still there').toHaveValue(
    'Call the bank about the card',
  );
  await expect(page.getByLabel('Tags', { exact: true })).toHaveValue('finance, phone');
  await expect(page.getByLabel('Priority', { exact: true })).toHaveValue('high');
  await expect(page.getByLabel('Due date', { exact: true })).toHaveValue('2030-03-15');
});
