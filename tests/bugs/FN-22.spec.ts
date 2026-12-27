import { test, expect } from '../../playwright-utils/fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test('[FN-22 · lost update in the UI] a card whose move fails on the network stays on the board', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-22');
  const task = await api.task({ title: 'Lost card' });
  await signIn(page, api.authToken!);
  await page.goto('/board.html');
  await page.route('**/position', (route) => route.abort('internetdisconnected'));

  await page.getByTestId('board-card').getByLabel('Move Lost card', { exact: true }).click();
  await page.getByRole('dialog').getByLabel('Column').selectOption({ label: 'In progress' });
  await page.getByRole('dialog').getByRole('button', { name: 'Move', exact: true }).click();

  await expect(page.locator('#board-error')).toBeVisible();
  // FR-26.4: the card is back in "To do", where the server still has it.
  await expect(page.getByRole('region', { name: 'To do', exact: true }).getByTestId('board-card')).toHaveText([/Lost card/]);
  expect((await api.column('To do')).cards.map((c) => c.id)).toEqual([task.id]);
});
