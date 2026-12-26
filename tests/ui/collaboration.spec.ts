import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueId, uniqueTitle } from '../../playwright-utils/test-data';

// Sharing, comments, search and export through the browser. Each test signs in
// fresh users through the API so that two people can be on screen independently.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Collaboration', () => {
  test('owner shares a task; the viewer finds it and can only read and comment', { tag: ['@FR-14.1', '@FR-14.4'] }, async ({
    browser,
    page,
    freshUser: owner,
    signIn,
    request,
  }) => {
    const viewerUser = buildUser();
    const viewerApi = new ApiClient(request);
    await viewerApi.signUp(viewerUser);
    const task = await owner.api.task({ title: uniqueTitle('Team task') });
    await signIn(page, owner.api.authToken!);

    await page.goto(`/task.html?id=${task.id}`);
    await page.getByRole('button', { name: 'Add people' }).click();
    const dialog = page.getByRole('dialog', { name: 'Share this task' });
    await dialog.getByRole('textbox', { name: 'Username' }).fill(viewerUser.username);
    await dialog.getByRole('combobox', { name: 'Access' }).selectOption('Viewer');
    await dialog.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('list', { name: 'People with access' })).toContainText(`${viewerUser.username} · viewer`);

    const viewerContext = await browser.newContext();
    const viewerPage = await viewerContext.newPage();
    await signIn(viewerPage, viewerApi.authToken!);
    await viewerPage.goto('/tasks.html');
    const shared = viewerPage.getByTestId('shared-item').filter({ hasText: task.title });
    await expect(shared).toContainText(`${owner.user.username} · viewer`);
    await shared.getByRole('link', { name: task.title }).click();

    await expect(viewerPage.getByRole('heading', { name: task.title })).toBeVisible();
    await expect(viewerPage.getByText('Your access: viewer')).toBeVisible();
    await expect(viewerPage.getByRole('heading', { name: 'Sharing' })).toBeHidden();
    await viewerPage.getByRole('textbox', { name: 'Comment' }).fill('Looks good to me');
    await viewerPage.getByRole('button', { name: 'Post comment' }).click();
    await expect(viewerPage.getByTestId('comment')).toContainText('Looks good to me');
    await viewerContext.close();

    await page.reload();
    await expect(page.getByTestId('comment').filter({ hasText: 'Looks good to me' })).toContainText(viewerUser.username);
  });

  test('owner revokes access from the task page', { tag: '@FR-14.3' }, async ({ page, freshUser: owner, signIn, request }) => {
    const user = buildUser();
    const userApi = new ApiClient(request);
    await userApi.signUp(user);
    const task = await owner.api.task({ title: uniqueTitle('Revoke in UI') });
    await owner.api.share(task.id, user.username, 'editor');
    await signIn(page, owner.api.authToken!);

    await page.goto(`/task.html?id=${task.id}`);
    await page.getByRole('button', { name: `Revoke access for ${user.username}` }).click();

    await expect(page.getByTestId('share-item')).toHaveCount(0);
    expect((await userApi.getTask(task.id)).status()).toBe(404);
  });

  // UI-13 on the task page: both accounts can open the task, so a wrong token would succeed silently.
  async function sharedWithEditor(owner: { api: ApiClient }, request: APIRequestContext) {
    const editorUser = buildUser();
    const editor = new ApiClient(request);
    await editor.signUp(editorUser);
    const task = await owner.api.task({ title: uniqueTitle('Two accounts') });
    await owner.api.share(task.id, editorUser.username, 'editor');
    return { task, editor };
  }

  test('a comment typed for one user is never posted with another user\'s token (UI-13)', async ({ page, freshUser: owner, signIn, request }) => {
    const { task, editor } = await sharedWithEditor(owner, request);
    await signIn(page, owner.api.authToken!);
    await page.goto(`/task.html?id=${task.id}`);
    await page.getByRole('textbox', { name: 'Comment' }).fill('Owner only: the budget is 10k');

    // The stored token changes under the open page (in this tab no storage event fires), then the user posts.
    await page.evaluate((token) => localStorage.setItem('taskflow.token', token), editor.authToken!);
    await page.getByRole('button', { name: 'Post comment' }).click();

    await expect(page.getByText('Your access: editor')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Comment' })).toHaveValue('');
    expect((await (await owner.api.comments(task.id)).json()).comments).toEqual([]);
  });

  test('the task page reloads for the new account when another tab signs in (UI-13)', async ({ context, freshUser: owner, signIn, request }) => {
    const { task, editor } = await sharedWithEditor(owner, request);
    const tab1 = await context.newPage();
    await signIn(tab1, owner.api.authToken!);
    await tab1.goto(`/task.html?id=${task.id}`);
    await expect(tab1.getByText('Your access: owner')).toBeVisible();
    await tab1.getByRole('textbox', { name: 'Comment' }).fill('Owner only: the budget is 10k');

    const tab2 = await context.newPage();
    await tab2.goto('/');
    await tab2.evaluate((token) => localStorage.setItem('taskflow.token', token), editor.authToken!);

    await expect(tab1.getByText('Your access: editor')).toBeVisible();
    await expect(tab1.getByRole('textbox', { name: 'Comment' })).toHaveValue('');
  });

  test('comment markup renders bold, code and safe links', { tag: '@FR-15.2' }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Markup') });
    await signIn(page, api.authToken!);

    await page.goto(`/task.html?id=${task.id}`);
    await page.getByRole('textbox', { name: 'Comment' }).fill('**Done** with `npm test`, see https://playwright.dev/docs/intro');
    await page.getByRole('button', { name: 'Post comment' }).click();

    const body = page.getByTestId('comment-text');
    await expect(body.locator('strong')).toHaveText('Done');
    await expect(body.locator('code')).toHaveText('npm test');
    const link = body.getByRole('link', { name: 'https://playwright.dev/docs/intro' });
    await expect(link).toHaveAttribute('href', 'https://playwright.dev/docs/intro');
    await expect(link).toHaveAttribute('rel', /noopener/);
  });

  test('an empty comment shows the server message', async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle() });
    await signIn(page, api.authToken!);

    await page.goto(`/task.html?id=${task.id}`);
    await page.getByRole('button', { name: 'Post comment' }).click();

    await expect(page.getByRole('alert').filter({ hasText: 'Comment must be' })).toHaveText('Comment must be 1-1000 characters');
  });

  test('a task without access shows "Task not found"', async ({ page, freshUser: owner, signIn, anonApi: stranger }) => {
    const task = await owner.api.task({ title: uniqueTitle('Hidden') });
    await stranger.signUp(buildUser());
    await signIn(page, stranger.authToken!);

    await page.goto(`/task.html?id=${task.id}`);

    await expect(page.getByRole('alert')).toHaveText('Task not found');
    await expect(page.getByText(task.title)).toHaveCount(0);
  });
});

test.describe('Search and export in the task list', () => {
  test('search updates the address, shows matching tasks and clears', { tag: ['@FR-11.1', '@FR-11.4'] }, async ({ page, freshUser: { api }, signIn }) => {
    const word = `kiwi${uniqueId()}`;
    const match = await api.task({ title: `Buy ${word}` });
    const other = await api.task({ title: uniqueTitle('Other') });
    await signIn(page, api.authToken!);
    await page.goto('/tasks.html');
    const rows = page.getByTestId('task-item');

    await page.getByRole('searchbox', { name: 'Search' }).fill(word.toUpperCase());
    await page.getByRole('button', { name: 'Search' }).click();

    await expect(page).toHaveURL(new RegExp(`\\?q=${word.toUpperCase()}$`));
    await expect(page.getByText(`Results for “${word.toUpperCase()}”`)).toBeVisible();
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText(match.title);

    await page.getByRole('searchbox', { name: 'Search' }).fill('');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(rows.filter({ hasText: other.title })).toBeVisible();
    await expect(page.getByTestId('search-info')).toBeHidden();
  });

  test('a search link opens with the results already filtered', async ({ page, freshUser: { api }, signIn }) => {
    const word = `plum${uniqueId()}`;
    await api.task({ title: `Pick ${word}` });
    await api.task({ title: uniqueTitle('Unrelated') });
    await signIn(page, api.authToken!);

    await page.goto(`/tasks.html?q=${word}`);

    await expect(page.getByRole('searchbox', { name: 'Search' })).toHaveValue(word);
    await expect(page.getByTestId('task-item')).toHaveCount(1);
  });

  test('a search without matches says so', async ({ page, freshUser: { api }, signIn }) => {
    await api.task({ title: uniqueTitle() });
    await signIn(page, api.authToken!);

    await page.goto(`/tasks.html?q=nothing-${uniqueId()}`);

    await expect(page.getByText('No tasks match your search')).toBeVisible();
  });

  test('Export CSV downloads the task list', { tag: '@FR-20.1' }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Exported') });
    await signIn(page, api.authToken!);
    await page.goto('/tasks.html');
    await expect(page.getByTestId('task-item')).toHaveCount(1);

    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const download = await downloading;

    expect(download.suggestedFilename()).toBe('tasks.csv');
    const { readFile } = await import('node:fs/promises');
    expect(await readFile(await download.path(), 'utf8')).toContain(task.title);
  });
});
