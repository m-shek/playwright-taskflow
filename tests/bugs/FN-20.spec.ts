import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle, dueText } from '../../playwright-utils/test-data';

test('[FN-20 · stale derived state] moving the due date to the future clears the Overdue mark at once', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-20');
  const task = await api.task({ title: uniqueTitle('Late'), due: '2000-01-01' });
  await signIn(page, api.authToken!);
  await page.goto(`/task.html?id=${task.id}`);
  const due = page.getByTestId('task-due');
  await expect(due).toContainText('Overdue');

  await page.getByLabel('Due date', { exact: true }).fill('2099-12-31');
  await page.getByRole('button', { name: 'Save date' }).click();

  await expect(due).toContainText(dueText('2099-12-31'));
  await expect(due, 'FR-17.5: the mark follows the new date without a reload').not.toContainText('Overdue');
});
