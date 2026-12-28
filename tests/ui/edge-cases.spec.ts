import type { Page } from '@playwright/test';
import { test, expect, TOKEN_KEY } from '../../playwright-utils/fixtures';
import { buildUser, uniqueTitle, dueText } from '../../playwright-utils/test-data';
import { ApiClient } from '../../playwright-utils/api-client';

// Browser branches that the page coverage report showed as never run: error answers, boundaries
// and guards on the task list and the task page. The API side is in api/edge-cases.api.spec.ts.
test.use({ storageState: { cookies: [], origins: [] } });

/** A calendar date in UTC, `days` after today. */
const utcDate = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function openTask(page: Page, taskId: string) {
  await page.goto(`/task.html?id=${taskId}`);
  await expect(page.locator('#task-title')).not.toBeEmpty();
}

test.describe('Task list', () => {
  test('an open task due in the future shows how many days are left, and one due today says so', { tag: ['@FR-17.4', '@FR-17.7'] }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    // The list counts days in the profile time zone; UTC makes "today" here and in the page agree.
    expect((await api.updateMe({ timeZone: 'UTC' })).status()).toBe(200);
    const tomorrow = await api.task({ title: uniqueTitle('Tomorrow'), due: utcDate(1) });
    const later = await api.task({ title: uniqueTitle('Later'), due: utcDate(3) });
    const today = await api.task({ title: uniqueTitle('Today'), due: utcDate(0) });
    const done = await api.task({ title: uniqueTitle('Done early'), due: utcDate(3) });
    expect((await api.updateTask(done.id, { done: true })).status()).toBe(200);

    await signIn(page, api.authToken!);
    await page.goto('/tasks.html');
    const due = (title: string) => page.getByTestId('task-item').filter({ hasText: title }).locator('.due');
    await expect(due(tomorrow.title)).toHaveText(`${dueText(tomorrow.due!)} · in 1 day`);
    await expect(due(later.title)).toHaveText(`${dueText(later.due!)} · in 3 days`);
    await expect(due(today.title)).toHaveText(`${dueText(today.due!)} · today`);
    await expect(due(done.title)).toHaveText(dueText(done.due!));
  });

  test('more than five tags are refused in the form before anything is sent', { tag: '@FR-3.3' }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    await signIn(page, api.authToken!);
    await page.goto('/tasks.html');
    const posts: string[] = [];
    page.on('request', (request) => request.method() === 'POST' && posts.push(request.url()));

    await page.getByLabel('Title', { exact: true }).fill(uniqueTitle('Too many tags'));
    await page.getByLabel('Tags', { exact: true }).fill('a, b, c, d, e, f');
    await page.getByRole('button', { name: 'Add task' }).click();

    await expect(page.locator('#error')).toHaveText('At most 5 tags are allowed');
    expect(posts).toEqual([]);
    expect((await api.taskPage()).total).toBe(0);
  });

  test('marking a task done after it was deleted elsewhere shows the error and drops the row', { tag: '@FR-3.9' }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Deleted elsewhere') });
    await signIn(page, api.authToken!);
    await page.goto('/tasks.html');
    const row = page.getByTestId('task-item').filter({ hasText: task.title });
    await expect(row).toBeVisible();

    expect((await api.deleteTask(task.id)).status()).toBe(204);
    await row.getByRole('checkbox', { name: `Mark "${task.title}" as done` }).click();

    await expect(page.locator('#list-error')).toHaveText('Task not found');
    await expect(row).toHaveCount(0);
  });

  test('a page number past the last page opens the last page and corrects the address', async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Only task') });
    await signIn(page, api.authToken!);
    await page.goto('/tasks.html?page=3');

    await expect(page.getByTestId('task-item').filter({ hasText: task.title })).toBeVisible();
    await expect(page.locator('#page-info')).toHaveText('Page 1 of 1');
    await expect(page).not.toHaveURL(/[?&]page=/);
  });
});

test.describe('Task page', () => {
  test('a done task is shown as done, with its tags', async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Finished'), tags: ['qa', 'release'], priority: 'low' });
    expect((await api.updateTask(task.id, { done: true })).status()).toBe(200);
    await signIn(page, api.authToken!);
    await openTask(page, task.id);

    await expect(page.locator('#task-meta')).toHaveText('Priority: low · Done · tags: qa, release');
  });

  test('attachment sizes from 1000 bytes are shown in kilobytes', { tag: '@FR-16.1' }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Sizes') });
    await api.attachment(task.id, 'small.txt', 'x'.repeat(999));
    await api.attachment(task.id, 'large.txt', 'x'.repeat(1500));
    await signIn(page, api.authToken!);
    await openTask(page, task.id);

    const items = page.getByTestId('attachment');
    await expect(items.filter({ hasText: 'small.txt' })).toHaveText(/small\.txt · 999 B/);
    await expect(items.filter({ hasText: 'large.txt' })).toHaveText(/large\.txt · 1\.5 KB/);
  });

  test('Upload without a chosen file asks for one and sends nothing', { tag: '@FR-16.1' }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('No file') });
    await signIn(page, api.authToken!);
    await openTask(page, task.id);
    const posts: string[] = [];
    page.on('request', (request) => request.method() === 'POST' && posts.push(request.url()));

    await page.getByTestId('attachments-card').getByRole('button', { name: 'Upload' }).click();

    await expect(page.locator('#attachment-error')).toHaveText('Choose a file to upload');
    expect(posts).toEqual([]);
  });

  test('downloading a file deleted elsewhere says it is not found', { tag: '@FR-16.3' }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Gone file') });
    const file = await api.attachment(task.id, 'gone.txt', 'soon deleted');
    await signIn(page, api.authToken!);
    await openTask(page, task.id);
    await expect(page.getByTestId('attachment')).toHaveText(/gone\.txt/);

    expect((await api.deleteAttachment(task.id, file.id)).status()).toBe(204);
    let downloaded = false;
    page.on('download', () => (downloaded = true));
    await page.getByRole('button', { name: 'Download gone.txt' }).click();

    await expect(page.getByRole('alert').filter({ hasText: 'File not found' })).toBeVisible();
    expect(downloaded).toBe(false);
  });

  test('saving a due date after the task changed elsewhere is refused, not overwritten', { tag: '@FR-18.3' }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Changed elsewhere') });
    await signIn(page, api.authToken!);
    await openTask(page, task.id);

    expect((await api.updateTask(task.id, { priority: 'high' })).status()).toBe(200);
    await page.getByLabel('Due date', { exact: true }).fill('2099-01-01');
    await page.getByRole('button', { name: 'Save date', exact: true }).click();

    await expect(page.locator('#due-error')).toHaveText('This task was changed elsewhere. Reload the page and try again.');
    const stored = (await (await api.getTask(task.id)).json()).task;
    expect(stored).toMatchObject({ priority: 'high', due: null });
  });

  test('a revoked stored token sends the visitor to log in with this task as the return address', { tag: ['@FR-2.6', '@FR-21.4'] }, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Come back here') });
    const token = api.authToken!;
    expect((await api.logout()).status()).toBe(204);
    await signIn(page, token);
    await page.goto(`/task.html?id=${task.id}`);

    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('next')).toBe(`/task.html?id=${task.id}`);
    expect(await page.evaluate((key) => localStorage.getItem(key), TOKEN_KEY)).toBeNull();
  });

  test('an action after the stored token changed in this tab reloads the page instead of acting as the new user', { tag: '@UI-13' }, async ({
    page,
    request,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Session bound') });
    const other = new ApiClient(request);
    await other.signUp(buildUser());
    await signIn(page, api.authToken!);
    await openTask(page, task.id);

    // The same tab gets no "storage" event, so only the guard in the submit handler can notice.
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [TOKEN_KEY, other.authToken!]);
    const patches: string[] = [];
    page.on('request', (request) => request.method() === 'PATCH' && patches.push(request.url()));
    await page.getByLabel('Due date', { exact: true }).fill('2099-01-01');
    await page.getByRole('button', { name: 'Save date', exact: true }).click();

    // Reloaded for the new account, which has no access to this task.
    await expect(page.locator('#page-error')).toHaveText('Task not found');
    expect(patches).toEqual([]);
    expect((await (await api.getTask(task.id)).json()).task.due).toBeNull();
  });
});

test('Tab on the last control of the share dialog moves focus back to the first', { tag: '@UI-11' }, async ({
  page,
  freshUser: { api },
  signIn,
}) => {
  const task = await api.task({ title: uniqueTitle('Tab wraps') });
  await signIn(page, api.authToken!);
  await openTask(page, task.id);
  await page.getByRole('button', { name: 'Add people' }).click();
  const dialog = page.getByRole('dialog', { name: 'Share this task' });
  const share = dialog.getByRole('button', { name: 'Share', exact: true });
  await share.focus();

  await page.keyboard.press('Tab');

  await expect(dialog.getByRole('textbox', { name: 'Username' })).toBeFocused();
});

test('the reset request form shows the server message for an invalid email', { tag: '@UI-2' }, async ({ page }) => {
  await page.goto('/forgot.html');
  await page.getByLabel('Email', { exact: true }).fill('not-an-email');
  await page.getByRole('button', { name: 'Send reset link' }).click();

  await expect(page.getByRole('alert')).toHaveText('Email is invalid');
  await expect(page.getByRole('status')).toBeHidden();
});
