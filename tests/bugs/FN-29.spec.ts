import { test, expect } from '../../playwright-utils/fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test('[FN-29 · WCAG 2.5.7, 2.1.1] a card is moved to another column with the keyboard only', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-29');
  const task = await api.task({ title: 'Keyboard card' });
  await signIn(page, api.authToken!);
  await page.goto('/board.html');
  await expect(page.getByTestId('board-card')).toHaveCount(1);

  // Tab through the page until the card's Move control has focus.
  let reached = false;
  for (let i = 0; i < 20 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Move Keyboard card');
  }
  expect(reached, 'the Move control is reachable with Tab').toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog').getByLabel('Column')).toBeFocused();
  await page.getByRole('dialog').getByLabel('Column').selectOption({ label: 'In progress' });
  await page.getByRole('dialog').getByRole('button', { name: 'Move', exact: true }).press('Enter');

  await expect.poll(async () => (await api.column('In progress')).cards.map((c) => c.id)).toEqual([task.id]);
});
