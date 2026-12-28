import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import type { ApiClient } from '../../playwright-utils/api-client';
import { uniqueTitle, dueText } from '../../playwright-utils/test-data';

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
  await expect(item).toContainText(dueText('2000-01-01'));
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

test.describe('network failures and fast moves (FR-26.4, FR-26.5)', () => {
  /** Moves a card with the "Move to" dialog (the page's own move path, without drag timing). */
  async function moveWithMenu(page: Page, title: string, columnName: string) {
    await page.getByRole('button', { name: `Move ${title}` }).click();
    await page.getByRole('dialog').getByLabel('Column').selectOption({ label: columnName });
    await page.getByRole('dialog').getByRole('button', { name: 'Move', exact: true }).click();
  }

  test('a move lost on the network puts the card back where the server has it, with a message', {
    tag: '@FR-26.4:network',
  }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Offline') });
    await openBoard(page, api, signIn);
    await page.route('**/position', (route) => route.abort('internetdisconnected'));

    await moveWithMenu(page, task.title, 'In progress');

    await expect(page.locator('#board-error')).toHaveText('The connection failed. The card is back where it was.');
    await expect(card(column(page, 'To do'), task.title)).toBeVisible();
    await expect(card(page, task.title)).toHaveCount(1);
    expect((await api.column('To do')).cards.map((c) => c.id)).toEqual([task.id]);
  });

  test('a move refused by the server (the column filled up meanwhile) is undone with the server\'s reason', {
    tag: '@FR-26.4:refused',
  }, async ({ page, freshUser: { api }, signIn }) => {
    const elsewhere = await api.task({ title: uniqueTitle('Elsewhere') });
    const task = await api.task({ title: uniqueTitle('Late') });
    await openBoard(page, api, signIn);
    // Another tab fills "In progress" after this page was loaded.
    const progress = await api.column('In progress');
    expect((await api.updateColumn(progress.id, { wipLimit: 1 })).status()).toBe(200);
    expect((await api.moveCard(elsewhere.id, { columnId: progress.id, index: 0 })).status()).toBe(200);

    await moveWithMenu(page, task.title, 'In progress');

    await expect(page.locator('#board-error')).toContainText('is at its limit of 1 cards');
    await expect(card(column(page, 'To do'), task.title)).toBeVisible();
    await expect(column(page, 'In progress').getByTestId('board-card')).toHaveCount(1);
  });

  test('two fast moves of one card run in order: the last choice wins and the card is shown once', {
    tag: '@FR-26.5',
  }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Fast') });
    await openBoard(page, api, signIn);
    // The first answer is slow: the server has saved the move, the page does not know yet.
    let first = true;
    await page.route('**/position', async (route) => {
      if (!first) return route.continue();
      first = false;
      const response = await route.fetch();
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.fulfill({ response });
    });

    await moveWithMenu(page, task.title, 'In progress');
    await moveWithMenu(page, task.title, 'Done');

    await expect(page.getByTestId('announcer')).toHaveText(`Moved ${task.title} to Done, position 1 of 1`);
    await expect(card(page, task.title)).toHaveCount(1);
    await expect(page.locator('#board-error')).toBeHidden();
    expect((await api.column('Done')).cards.map((c) => c.id)).toEqual([task.id]);
  });
});

test('ticking a task done in the list puts its card in Done on the board', { tag: '@FR-24.4' }, async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('Ticked') });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');

  await page.getByTestId('task-item').filter({ hasText: task.title }).getByRole('checkbox').check();
  await expect(page.getByTestId('task-item').filter({ hasText: task.title })).toHaveClass(/done/);
  await page.getByRole('link', { name: 'Board', exact: true }).click();

  await expect(card(column(page, 'Done'), task.title)).toBeVisible();
});

test.describe('columns on the page (FR-25.1–25.3)', () => {
  test('a column is added, renamed and given a WIP limit from the board', { tag: '@FR-25.2' }, async ({ page, freshUser: { api }, signIn }) => {
    await openBoard(page, api, signIn);

    await page.getByLabel('Column name', { exact: true }).fill('  Review  ');
    await page.getByRole('button', { name: 'Add column' }).click();
    await expect(page.getByTestId('announcer')).toHaveText('Added column Review');
    await expect(page.getByLabel('Column name', { exact: true })).toHaveValue('');

    const review = column(page, 'Review');
    await review.getByText('Settings for Review').click();
    await review.getByLabel('Name', { exact: true }).fill('Code review');
    await review.getByLabel('WIP limit (empty for none)').fill('2');
    await review.getByRole('button', { name: 'Save column' }).click();

    await expect(page.getByTestId('announcer')).toHaveText('Saved column Code review');
    await expect(column(page, 'Code review').getByTestId('column-count')).toHaveText('0 / 2');
    const saved = (await api.board()).columns.find((c) => c.name === 'Code review');
    expect(saved?.wipLimit).toBe(2);
  });

  test('a bad name is refused next to the form, both when adding and when renaming', { tag: '@FR-25.1' }, async ({ page, freshUser: { api }, signIn }) => {
    await openBoard(page, api, signIn);

    await page.getByLabel('Column name', { exact: true }).fill('To do');
    await page.getByRole('button', { name: 'Add column' }).click();
    await expect(page.locator('#column-error')).toHaveText('A column with this name already exists');

    const progress = column(page, 'In progress');
    await progress.getByText('Settings for In progress').click();
    await progress.getByLabel('Name', { exact: true }).fill('');
    await progress.getByRole('button', { name: 'Save column' }).click();
    await expect(progress.getByRole('alert')).toHaveText('Column name is required');
  });

  test('a column with a card is not deleted and says why; an empty one is', { tag: '@FR-25.3' }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Keeps column') });
    const progress = await api.column('In progress');
    expect((await api.moveCard(task.id, { columnId: progress.id, index: 0 })).status()).toBe(200);
    expect((await api.addColumn({ name: 'Later' })).status()).toBe(201);
    await openBoard(page, api, signIn);

    const busy = column(page, 'In progress');
    await busy.getByText('Settings for In progress').click();
    await busy.getByRole('button', { name: 'Delete column' }).click();
    await expect(busy.getByRole('alert')).toHaveText('The column has 1 card: move it to another column first');
    await expect(card(busy, task.title)).toBeVisible();

    const later = column(page, 'Later');
    await later.getByText('Settings for Later').click();
    await later.getByRole('button', { name: 'Delete column' }).click();
    await expect(page.getByTestId('announcer')).toHaveText('Deleted column Later');
    await expect(column(page, 'Later')).toHaveCount(0);
    // The done column offers no delete button at all.
    const done = column(page, 'Done');
    await done.getByText('Settings for Done').click();
    await expect(done.getByRole('button', { name: 'Delete column' })).toBeHidden();
  });
});

test('logging out from the board ends the session', { tag: '@UI-15' }, async ({ page, freshUser: { api }, signIn }) => {
  await openBoard(page, api, signIn);

  await page.getByRole('button', { name: 'Log out' }).click();

  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  expect((await api.boardResponse()).status()).toBe(401);
});

test('a board opened with an expired session goes to the login page', { tag: '@UI-15' }, async ({ page, signIn }) => {
  await signIn(page, 'expired-or-forged-token');

  await page.goto('/board.html');

  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('taskflow.token'))).toBeNull();
});
