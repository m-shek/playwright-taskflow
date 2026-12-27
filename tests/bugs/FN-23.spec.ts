import { test, expect } from '../../playwright-utils/fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test('[FN-23 · double submit] two fast moves of one card end where the user moved it last', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-23');
  const task = await api.task({ title: 'Fast card' });
  await signIn(page, api.authToken!);
  await page.goto('/board.html');
  let first = true;
  let firstAnswered = false;
  let secondSentAfterAnswer: boolean | undefined;
  await page.route('**/position', async (route) => {
    if (!first) {
      secondSentAfterAnswer = firstAnswered;
      return route.continue();
    }
    first = false;
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.fulfill({ response });
    firstAnswered = true;
  });

  for (const target of ['In progress', 'Done']) {
    await page.getByTestId('board-card').getByLabel('Move Fast card', { exact: true }).click();
    await page.getByRole('dialog').getByLabel('Column').selectOption({ label: target });
    await page.getByRole('dialog').getByRole('button', { name: 'Move', exact: true }).click();
  }

  // FR-26.5: the second move waits for the first, so it is sent with the new version and lands.
  await expect.poll(() => secondSentAfterAnswer, { message: 'the second move is sent' }).not.toBeUndefined();
  expect(secondSentAfterAnswer, 'the second move waits for the answer to the first').toBe(true);
  await expect.poll(async () => (await api.column('Done')).cards.map((c) => c.id)).toEqual([task.id]);
  await expect(page.getByTestId('board-card')).toHaveCount(1);
});
