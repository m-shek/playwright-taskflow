import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-18 · state in the URL] a link copied with the Open filter opens the same filtered list', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-18');
  const open = await api.task({ title: uniqueTitle('Open') });
  const done = await api.task({ title: uniqueTitle('Done') });
  await api.updateTask(done.id, { done: true });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  // The first load ends before the click: otherwise its late answer can redraw the unfiltered list.
  await expect(page.getByTestId('task-item')).toHaveCount(2);
  await page.getByRole('group', { name: 'Filter tasks' }).getByRole('button', { name: 'Open' }).click();
  await expect(page.getByTestId('task-item')).toHaveCount(1);

  // The user copies the address and opens it in a new tab (or sends it to a colleague).
  const tab = await page.context().newPage();
  await tab.goto(page.url());

  const openFilter = tab.getByRole('group', { name: 'Filter tasks' }).getByRole('button', { name: 'Open' });
  await expect(openFilter, 'R-05: the filter lives in the address').toHaveAttribute('aria-pressed', 'true');
  await expect(tab.getByTestId('task-item')).toHaveCount(1);
  await expect(tab.getByTestId('task-item')).toContainText(open.title);
});
