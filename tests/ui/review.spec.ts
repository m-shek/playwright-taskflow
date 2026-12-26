import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';
import { buildUser } from '../../playwright-utils/test-data';

test.use({ storageState: { cookies: [], origins: [] } });

for (const next of ['/a/..//evil.example/', '/%2e//evil.example/', '/\t/evil.example/', '/\n/evil.example/', '//evil.example/', '/\\evil.example/']) {
  test(`login rejects normalized external next ${JSON.stringify(next)}`, async ({ page, freshUser: { user }, baseURL }) => {
    const external: string[] = [];
    await page.route((url) => url.origin !== new URL(baseURL!).origin, (route) => {
      external.push(route.request().url());
      return route.abort();
    });
    await page.goto(`/?next=${encodeURIComponent(next)}`);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(`${baseURL}/tasks.html`);
    expect(external).toEqual([]);
  });
}

for (const next of ['/%2F%2Fevil.example/', '/%5Cevil.example/', '/task.html?value=%0a%0d%09', '/tasks.html?q=hello%20world']) {
  test(`encoded next stays on the local origin: ${next}`, async ({ page, freshUser: { api }, signIn, baseURL }) => {
    const external: string[] = [];
    await page.route((url) => url.origin !== new URL(baseURL!).origin, (route) => {
      external.push(route.request().url());
      return route.abort();
    });
    await signIn(page, api.authToken!);
    await page.goto(`/?next=${encodeURIComponent(next)}`);
    // Compare path and decoded parameters: the task list rewrites its own query
    // with URLSearchParams, which encodes a space as "+" instead of "%20".
    const expected = new URL(next, baseURL!);
    await expect(page).toHaveURL((url) => url.origin === expected.origin && url.pathname === expected.pathname);
    for (const [key, value] of expected.searchParams) {
      expect(new URL(page.url()).searchParams.get(key), `parameter ${key}`).toBe(value);
    }
    expect(external).toEqual([]);
  });
}

test('registration counts username graphemes and rejects overflow without a request', { tag: '@FR-5.4' }, async ({ page }) => {
  const user = buildUser();
  await page.goto('/register.html');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByLabel('Username').fill('😀'.repeat(21));
  await expect(page.getByTestId('username-counter')).toHaveText('21 / 20 (minimum 3)');
  const posts: string[] = [];
  page.on('request', (req) => { if (req.method() === 'POST') posts.push(req.url()); });
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toHaveText('Username must be 3-20 characters');
  expect(posts).toEqual([]);
});

test('tags count normalized graphemes and reject overflow without a request', { tag: '@FR-5.4' }, async ({ page, freshUser: { api }, signIn }) => {
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  await page.getByLabel('Title', { exact: true }).fill(uniqueTitle());
  await page.getByLabel('Tags').fill('🇰🇿'.repeat(21));
  await expect(page.getByTestId('tags-counter')).toHaveText('1 / 5 tags; 21 / 20 characters per tag');
  const posts: string[] = [];
  page.on('request', (req) => { if (req.method() === 'POST') posts.push(req.url()); });
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('alert')).toHaveText('Each tag must be at most 20 characters');
  expect(posts).toEqual([]);
});

test('task details, shared titles, tags and markup keep HTML inert', async ({ page, freshUser: owner, anonApi: viewer, signIn }) => {
  const user = buildUser();
  await viewer.signUp(user);
  const title = '<img src=x onerror="window.__reviewXss=1">';
  const task = await owner.api.task({ title, tags: ['<svg/onload=x>'] });
  await owner.api.share(task.id, user.username, 'viewer');
  await owner.api.addComment(task.id, '**<svg onload="window.__reviewXss=1">** `javascript:alert(1)` https://example.test/"onmouseover=alert(1)');
  await signIn(page, viewer.authToken!);
  await page.goto('/tasks.html');
  const row = page.getByTestId('shared-item').filter({ hasText: title });
  await expect(row.getByRole('link', { name: title })).toBeVisible();
  await row.getByRole('link', { name: title }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Priority: medium · Open · tags: <svg/onload=x>', { exact: true })).toBeVisible();
  const comment = page.getByTestId('comment');
  await expect(comment).toContainText('<svg onload="window.__reviewXss=1">');
  await expect(comment.getByRole('link')).toHaveAttribute('href', 'https://example.test/');
  expect(await page.evaluate(() => ({ elements: document.querySelectorAll('img,svg,[onmouseover]').length, marker: (window as unknown as { __reviewXss?: number }).__reviewXss }))).toEqual({ elements: 0, marker: undefined });
});

test('delete dialog cancels on Escape and returns keyboard focus', async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle() });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const remove = page.getByRole('button', { name: `Delete "${task.title}"` });
  // Opened from the keyboard, as a keyboard user would: Safari does not focus a button on a mouse click.
  await remove.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Delete task?' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
  expect((await api.getTask(task.id)).status()).toBe(200);
});

test('long shared titles and comments fit at 375 pixels', async ({ page, freshUser: owner, anonApi: viewer, signIn }) => {
  const user = buildUser();
  await viewer.signUp(user);
  const task = await owner.api.task({ title: 'W'.repeat(100) });
  await owner.api.share(task.id, user.username, 'viewer');
  await owner.api.addComment(task.id, 'W'.repeat(1000));
  await signIn(page, viewer.authToken!);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/tasks.html');
  const row = page.getByTestId('shared-item');
  await expect(row).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await row.getByRole('link', { name: task.title }).click();
  await expect(page.getByTestId('comment')).toContainText('W'.repeat(1000));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('a multi-digit page survives reload and Back from a task', async ({ page, freshUser: { api }, signIn }) => {
  // Use a small mocked page size to test UI navigation without creating 451 tasks.
  const title = uniqueTitle('Tenth page');
  const task = await api.task({ title });
  await signIn(page, api.authToken!);
  await page.route('**/api/tasks?*', (route) => {
    const tenth = new URL(route.request().url()).searchParams.get('page') === '10';
    return route.fulfill({ json: { tasks: tenth ? [task] : [], total: 451, pages: 10 } });
  });
  await page.goto('/tasks.html?page=10');
  await expect(page.getByRole('navigation', { name: 'Pages' })).toContainText('Page 10 of 10');
  await page.getByRole('link', { name: title }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('navigation', { name: 'Pages' })).toContainText('Page 10 of 10');
  await page.reload();
  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await expect(page).toHaveURL(/page=10$/);
});

for (const field of ['title', 'comment'] as const) {
  test(`${field} rejects too many UTF-16 units before sending`, { tag: ['@FR-5.2', '@FR-5.4'] }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle() });
    await signIn(page, api.authToken!);
    await page.goto(field === 'title' ? '/tasks.html' : `/task.html?id=${task.id}`);
    const posts: string[] = [];
    page.on('request', (req) => { if (req.method() === 'POST') posts.push(req.url()); });
    await page.getByRole('textbox', { name: field === 'title' ? 'Title' : 'Comment', exact: true }).fill('Z' + '\u0301'.repeat(field === 'title' ? 1000 : 10000));
    await page.getByRole('button', { name: field === 'title' ? 'Add task' : 'Post comment' }).click();
    await expect(page.getByRole('alert').filter({ hasText: field === 'title' ? 'Title' : 'Comment' })).toBeVisible();
    expect(posts).toEqual([]);
  });
}
