import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test.use({ storageState: { cookies: [], origins: [] } });

test('the task list pages through more than 20 tasks with Previous and Next', { tag: '@FR-11.3' }, async ({
  page,
  freshUser: { api },
  signIn,
}) => {
  const created = [];
  for (let i = 0; i < 22; i++) created.push(await api.task({ title: uniqueTitle(`Bulk ${i}`) }));
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const rows = page.getByTestId('task-item');
  const pager = page.getByRole('navigation', { name: 'Pages' });

  await expect(rows).toHaveCount(20);
  await expect(pager).toContainText('Page 1 of 2');
  await expect(pager.getByRole('button', { name: 'Previous' })).toBeDisabled();
  // Newest first: the two oldest tasks are on page 2.
  await expect(rows.filter({ hasText: created[0].title })).toHaveCount(0);

  await pager.getByRole('button', { name: 'Next' }).click();

  await expect(pager).toContainText('Page 2 of 2');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(created[1].title);
  await expect(rows.nth(1)).toContainText(created[0].title);
  await expect(pager.getByRole('button', { name: 'Next' })).toBeDisabled();

  await pager.getByRole('button', { name: 'Previous' }).click();
  await expect(rows).toHaveCount(20);
});

test('the pager is hidden while all tasks fit on one page', async ({ page, freshUser: { api }, signIn }) => {
  await api.task({ title: uniqueTitle() });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  await expect(page.getByTestId('task-item')).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Pages' })).toBeHidden();
});
