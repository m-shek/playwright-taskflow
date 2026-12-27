import { test, expect } from '../../playwright-utils/fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test('[FN-25 · second path] the "Move to" menu respects the WIP limit like dragging does', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-25');
  const first = await api.task({ title: 'In work' });
  const second = await api.task({ title: 'Waiting' });
  const progress = await api.column('In progress');
  expect((await api.updateColumn(progress.id, { wipLimit: 1 })).status()).toBe(200);
  expect((await api.moveCard(first.id, { columnId: progress.id, index: 0 })).status()).toBe(200);
  await signIn(page, api.authToken!);
  await page.goto('/board.html');

  // By label, not role: the control's kind is FN-29's business, not this detector's.
  await page.getByTestId('board-card').getByLabel('Move Waiting', { exact: true }).click();
  const option = page.getByRole('dialog').getByLabel('Column').locator('option', { hasText: 'In progress' });
  await expect(option, 'UI-16: a full column is not offered').toBeDisabled();
  // The page names the control it used; the server must answer a menu move as it answers a drag (FR-26.3).
  // Compared, not fixed to 409, so the detector stays quiet when only FN-26 drops the server check altogether.
  const viaDrag = await api.moveCard(second.id, { columnId: progress.id, index: 1, via: 'drag' });
  const viaMenu = await api.moveCard(second.id, { columnId: progress.id, index: 1, via: 'menu' });
  expect(viaMenu.status()).toBe(viaDrag.status());
});
