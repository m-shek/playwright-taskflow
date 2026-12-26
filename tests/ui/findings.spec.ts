import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Real defects found by probing the app with bug classes from the Gemini list.
// Reports: docs/findings/R-03.md … R-08.md.
test.use({ storageState: { cookies: [], origins: [] } });

test('[R-03] a long word without spaces wraps instead of widening the page', async ({ page, freshUser: { api }, signIn }) => {
  const word = 'A' + 'W'.repeat(95);
  await api.task({ title: word });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const row = page.getByTestId('task-item').filter({ hasText: word });
  await expect(row).toBeVisible();
  const overflow = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    row: Math.max(...[...document.querySelectorAll('#task-list li')].map((li) => li.scrollWidth - li.clientWidth)),
  }));
  expect(overflow).toEqual({ page: 0, row: 0 });
});

test('[R-04] the done checkbox is at least 24×24 px (WCAG 2.5.8)', async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle() });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const box = await page.getByRole('checkbox', { name: `Mark "${task.title}" as done` }).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(24);
  expect(box!.height).toBeGreaterThanOrEqual(24);
});

test('[R-05] the status filter survives opening a task and going back', async ({ page, freshUser: { api }, signIn }) => {
  const open = await api.task({ title: uniqueTitle('Open') });
  const done = await api.task({ title: uniqueTitle('Done') });
  await api.updateTask(done.id, { done: true });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const filters = page.getByRole('group', { name: 'Filter tasks' });
  const rows = page.getByTestId('task-item');

  await filters.getByRole('button', { name: 'Open' }).click();
  await expect(rows).toHaveCount(1);
  await rows.getByRole('link', { name: open.title }).click();
  await expect(page.getByRole('heading', { name: open.title })).toBeVisible();
  await page.goBack();

  await expect(filters.getByRole('button', { name: 'Open' })).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(open.title);
});

test('[R-06] a task link opened while signed out leads to that task after login', async ({ page, freshUser: { api, user } }) => {
  const task = await api.task({ title: uniqueTitle('Deep link') });

  await page.goto(`/task.html?id=${task.id}`);
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page).toHaveURL(new RegExp(`/task\\.html\\?id=${task.id}$`));
  await expect(page.getByRole('heading', { name: task.title })).toBeVisible();
});

for (const next of ['//evil.example/phish', 'https://evil.example/', '/\\evil.example', 'javascript:alert(1)']) {
  test(`[R-06] next=${next} is ignored after login`, async ({ page, freshUser: { user } }) => {
    // The return address must stay inside the app: no open redirect (FR-21.4).
    // Match the host, not the URL text: our own login URL contains "evil.example" in ?next=.
    await page.route((url) => url.hostname.endsWith('evil.example'), (route) => route.abort());

    await page.goto(`/?next=${encodeURIComponent(next)}`);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL(/\/tasks\.html$/);
  });
}

test('[R-07] deleting a task asks for confirmation and can be cancelled', async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('Keep or delete') });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const row = page.getByTestId('task-item').filter({ hasText: task.title });

  await row.getByRole('button', { name: `Delete "${task.title}"` }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete task?' });
  await expect(dialog).toContainText(task.title);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await expect(dialog).toBeHidden();
  await expect(row).toBeVisible();
  expect((await api.getTask(task.id)).status()).toBe(200);

  await row.getByRole('button', { name: `Delete "${task.title}"` }).click();
  await dialog.getByRole('button', { name: 'Delete task' }).click();

  await expect(row).toHaveCount(0);
  expect((await api.getTask(task.id)).status()).toBe(404);
});

test('[R-08] the title field counts visible characters and enforces the server limit', { tag: '@FR-5.4' }, async ({ page, freshUser: { api }, signIn }) => {
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const title = page.getByLabel('Title');
  const posts: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/tasks') && posts.push(r.url()));

  await title.fill('😀'.repeat(60));
  await expect(page.getByTestId('title-counter')).toHaveText('60 / 100');

  await title.fill('t'.repeat(101));
  await expect(page.getByTestId('title-counter')).toHaveText('101 / 100');
  await page.getByRole('button', { name: 'Add task' }).click();

  await expect(page.getByRole('alert')).toHaveText('Title must be at most 100 characters');
  expect(posts, 'nothing is sent while over the limit').toEqual([]);
});

test('[R-08] the comment field counts visible characters against the server limit', { tag: '@FR-5.4' }, async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle() });
  await signIn(page, api.authToken!);
  await page.goto(`/task.html?id=${task.id}`);

  const posts: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith(`/api/tasks/${task.id}/comments`) && posts.push(r.url()));

  await page.getByRole('textbox', { name: 'Comment' }).fill('c'.repeat(1001));

  await expect(page.getByTestId('comment-counter')).toHaveText('1001 / 1000');
  await page.getByRole('button', { name: 'Post comment' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Comment' })).toHaveText('Comment must be 1-1000 characters');
  await expect(page.getByTestId('comment')).toHaveCount(0);
  expect(posts, 'nothing is sent while over the limit').toEqual([]);
});
