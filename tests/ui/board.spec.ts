import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import type { ApiClient } from '../../playwright-utils/api-client';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Kanban board page, requirements 3.0 (UI-15…UI-19).
test.use({ storageState: { cookies: [], origins: [] } });

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const card = (scope: Page | Locator, title: string) => scope.getByTestId('board-card').filter({ hasText: title });

async function openBoard(page: Page, api: ApiClient, signIn: (page: Page, token: string) => Promise<void>) {
  await signIn(page, api.authToken!);
  await page.goto('/board.html');
  await expect(page.getByTestId('board')).toHaveAttribute('aria-busy', 'false');
}

test('the task list links to the board; a card shows title, tags, priority and the Overdue mark and opens the task', {
  tag: '@UI-15',
}, async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('Card'), tags: ['ops'], priority: 'high', due: '2000-01-01' });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');

  await page.getByRole('link', { name: 'Board', exact: true }).click();

  await expect(page).toHaveURL(/\/board\.html$/);
  const item = card(column(page, 'To do'), task.title);
  await expect(item).toContainText('ops');
  await expect(item).toContainText('high');
  await expect(item).toContainText('Due 2000-01-01');
  await expect(item).toContainText('Overdue');
  await item.getByRole('link', { name: task.title }).click();
  await expect(page).toHaveURL(new RegExp(`/task\\.html\\?id=${task.id}$`));
});

test('a card dragged with the mouse lands in the other column, and the server keeps it there', {
  tag: '@FR-26.1',
}, async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('Drag me') });
  await openBoard(page, api, signIn);

  await card(page, task.title).dragTo(column(page, 'In progress').getByRole('list'));

  await expect(card(column(page, 'In progress'), task.title)).toBeVisible();
  await expect.poll(async () => (await api.column('In progress')).cards.map((c) => c.id)).toEqual([task.id]);
});

test('"Move to" works from the keyboard: column and position are chosen in a dialog', {
  tag: '@UI-16',
}, async ({ page, freshUser: { api }, signIn }) => {
  const first = await api.task({ title: uniqueTitle('First') });
  const second = await api.task({ title: uniqueTitle('Second') });
  const progress = await api.column('In progress');
  expect((await api.moveCard(first.id, { columnId: progress.id, index: 0 })).status()).toBe(200);
  await openBoard(page, api, signIn);

  await page.getByRole('button', { name: `Move ${second.title}` }).press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Column')).toBeFocused();
  await dialog.getByLabel('Column').selectOption({ label: 'In progress' });
  await dialog.getByLabel('Position').selectOption({ label: '1' });
  await dialog.getByRole('button', { name: 'Move', exact: true }).press('Enter');

  await expect(column(page, 'In progress').getByTestId('board-card')).toHaveText([new RegExp(second.title), new RegExp(first.title)]);
  await expect.poll(async () => (await api.column('In progress')).cards.map((c) => c.id)).toEqual([second.id, first.id]);
});

test('after a move the live region says where the card went, and focus stays on the card', {
  tag: '@UI-17',
}, async ({ page, freshUser: { api }, signIn }) => {
  await api.task({ title: uniqueTitle('Other') });
  const task = await api.task({ title: uniqueTitle('Announced') });
  await openBoard(page, api, signIn);

  await page.getByRole('button', { name: `Move ${task.title}` }).click();
  await page.getByRole('dialog').getByLabel('Column').selectOption({ label: 'Done' });
  await page.getByRole('dialog').getByRole('button', { name: 'Move', exact: true }).click();

  await expect(page.getByTestId('announcer')).toHaveText(`Moved ${task.title} to Done, position 1 of 1`);
  await expect(card(column(page, 'Done'), task.title).getByRole('button', { name: `Move ${task.title}` })).toBeFocused();
});

test('a column header shows cards and limit; a full column says "full" in text and takes no card from the menu', {
  tag: '@UI-18',
}, async ({ page, freshUser: { api }, signIn }) => {
  const first = await api.task({ title: uniqueTitle('In work') });
  const second = await api.task({ title: uniqueTitle('Waiting') });
  const progress = await api.column('In progress');
  expect((await api.updateColumn(progress.id, { wipLimit: 1 })).status()).toBe(200);
  expect((await api.moveCard(first.id, { columnId: progress.id, index: 0 })).status()).toBe(200);
  await openBoard(page, api, signIn);

  await expect(column(page, 'In progress').getByTestId('column-count')).toHaveText('1 / 1 · full');
  await expect(column(page, 'To do').getByTestId('column-count')).toHaveText('1');

  await page.getByRole('button', { name: `Move ${second.title}` }).click();
  const option = page.getByRole('dialog').getByLabel('Column').locator('option', { hasText: 'In progress' });
  await expect(option).toHaveText('In progress (full)');
  await expect(option).toBeDisabled();
});

test.describe('on a 375 px touch screen', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test('the columns scroll inside the board, the page does not; a card is dragged by its handle with touch', {
    tag: '@UI-19',
  }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Touch') });
    await openBoard(page, api, signIn);

    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    const board = page.getByTestId('board');
    expect(await board.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);

    // Touch drag: press on the handle, lift over the second column.
    const target = column(page, 'In progress');
    await target.scrollIntoViewIfNeeded();
    const handle = card(page, task.title).getByTestId('drag-handle');
    const box = (await target.boundingBox())!;
    const point = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, pointerId: 7, pointerType: 'touch', bubbles: true };
    await handle.dispatchEvent('pointerdown', point);
    await handle.dispatchEvent('pointerup', point);

    await expect(card(target, task.title)).toBeVisible();
    await expect.poll(async () => (await api.column('In progress')).cards.map((c) => c.id)).toEqual([task.id]);
  });
});
