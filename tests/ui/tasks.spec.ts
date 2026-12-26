import { test, expect, TOKEN_KEY } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// This group shares one signed-in user (see auth.setup.ts) and runs in parallel,
// so each test uses a unique title and scopes its assertions to its own task.

test.describe('Tasks', () => {
  test('user creates a task with tags and priority', { tag: '@FR-3.1' }, async ({ page }) => {
    const title = uniqueTitle('Write release notes');

    await page.goto('/tasks.html');
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Tags').fill('docs, Release');
    await page.getByLabel('Priority').selectOption('High');
    await page.getByRole('button', { name: 'Add task' }).click();

    const task = page.getByTestId('task-item').filter({ hasText: title });
    await expect(task).toBeVisible();
    await expect(task.locator('.tag')).toHaveText(['docs', 'release']);
    await expect(task).toContainText('high');
    await expect(page.getByLabel('Title')).toHaveValue('');
  });

  test('duplicate tags are rejected', { tag: ['@FR-3.4', '@UI-4'] }, async ({ page }) => {
    const title = uniqueTitle('Duplicate tags');

    await page.goto('/tasks.html');
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Tags').fill('qa, QA');
    await page.getByRole('button', { name: 'Add task' }).click();

    await expect(page.getByRole('alert')).toHaveText('Tags must be unique');
    await expect(page.getByTestId('task-item').filter({ hasText: title })).toHaveCount(0);
  });

  test('completing a task moves it from Open to Done', { tag: ['@FR-3.8', '@FR-3.9'] }, async ({ page, api }) => {
    // Arrange through the API: faster and independent of the creation form.
    const task = await api.task({ title: uniqueTitle('Complete me') });
    await page.goto('/tasks.html');
    const row = page.getByTestId('task-item').filter({ hasText: task.title });
    const update = page.waitForResponse(
      (r) => r.url().endsWith(`/api/tasks/${task.id}`) && r.request().method() === 'PATCH',
    );

    await row.getByRole('checkbox', { name: `Mark "${task.title}" as done` }).check();
    expect((await update).status()).toBe(200);

    const filters = page.getByRole('group', { name: 'Filter tasks' });
    await filters.getByRole('button', { name: 'Open' }).click();
    await expect(row).toHaveCount(0);
    await filters.getByRole('button', { name: 'Done' }).click();
    await expect(row).toBeVisible();
    await expect(row.getByRole('checkbox')).toBeChecked();
    expect((await (await api.getTask(task.id)).json()).task.done).toBe(true);
  });

  test('deleting a task removes it from the list and the API', { tag: ['@FR-3.11', '@UI-3'] }, async ({ page, api }) => {
    const task = await api.task({ title: uniqueTitle('Delete me') });
    await page.goto('/tasks.html');

    await page.getByRole('button', { name: `Delete "${task.title}"` }).click();
    await page.getByRole('dialog', { name: 'Delete task?' }).getByRole('button', { name: 'Delete task' }).click();

    await expect(page.getByTestId('task-item').filter({ hasText: task.title })).toHaveCount(0);
    expect((await api.getTask(task.id)).status()).toBe(404);
  });

  test('task list survives a page reload', { tag: '@FR-2.3' }, async ({ page }) => {
    const title = uniqueTitle('Persisted');

    await page.goto('/tasks.html');
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByTestId('task-item').filter({ hasText: title })).toBeVisible();

    await page.reload();

    await expect(page.getByTestId('task-item').filter({ hasText: title })).toBeVisible();
  });

  test('shows an error when the API is unavailable', { tag: '@FR-3.13' }, async ({ page }) => {
    // Network mocking: the create request fails with a server error.
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: { message: 'Internal server error' } }),
      });
    });

    const title = uniqueTitle('Never saved');
    await page.goto('/tasks.html');
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Add task' }).click();

    await expect(page.getByRole('alert')).toHaveText('Internal server error');
    await expect(page.getByLabel('Title')).toHaveValue(title);
    await expect(page.getByTestId('task-item').filter({ hasText: title })).toHaveCount(0);
  });
});

test.describe('Tasks in an isolated account', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page, freshUser: { user, api } }) => {
    const response = await api.login(user.email, user.password);
    expect(response.status()).toBe(200);
    const { token } = await response.json();
    await page.addInitScript(({ key, token }) => localStorage.setItem(key, token), { key: TOKEN_KEY, token });
  });

  test('empty title shows a validation error and creates nothing', { tag: ['@FR-3.2', '@UI-2'] }, async ({ page, freshUser: { api } }) => {
    await page.goto('/tasks.html');
    await expect(page.getByText('No tasks yet', { exact: true })).toBeVisible();
    const createRequest = page.waitForResponse(
      (r) => r.url().endsWith('/api/tasks') && r.request().method() === 'POST',
    );

    await page.getByLabel('Title').fill('   ');
    await page.getByRole('button', { name: 'Add task' }).click();

    expect((await createRequest).status()).toBe(422);
    await expect(page.getByRole('alert')).toHaveText('Title is required');
    await expect(page.getByTestId('task-item')).toHaveCount(0);
    const saved = await api.listTasks();
    expect(saved.status()).toBe(200);
    expect((await saved.json()).tasks).toEqual([]);
  });

  test('newly created task appears before existing tasks and stays first after reload', { tag: '@FR-3.7' }, async ({ page, freshUser: { api } }) => {
    const first = await api.task({ title: uniqueTitle('First') });
    const second = await api.task({ title: uniqueTitle('Second') });
    const title = uniqueTitle('Newest');
    await page.goto('/tasks.html');
    const rows = page.getByTestId('task-item');
    await expect(rows).toHaveText([`${second.title}mediumDelete`, `${first.title}mediumDelete`]);

    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Add task' }).click();

    const expected = [title, second.title, first.title].map((value) => `${value}mediumDelete`);
    await expect(rows).toHaveText(expected);
    await page.reload();
    await expect(rows).toHaveText(expected);
  });

  test('HTML in a task title renders as literal text after creation and reload', { tag: '@FR-3.12' }, async ({ page }) => {
    const title = uniqueTitle('<img src="/missing" alt="injected" onerror="alert(1)"> & <b>text</b>');
    await page.goto('/tasks.html');

    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Add task' }).click();

    const row = page.getByTestId('task-item').filter({ hasText: title });
    await expect(row.getByText(title, { exact: true })).toBeVisible();
    await expect(row.getByRole('checkbox', { name: `Mark "${title}" as done`, exact: true })).not.toBeChecked();
    await expect(page.getByRole('img', { name: 'injected' })).toHaveCount(0);
    await page.reload();
    await expect(row.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'injected' })).toHaveCount(0);
  });

  test('filters expose exactly one pressed button and show the matching tasks', { tag: '@FR-3.8' }, async ({ page, freshUser: { api } }) => {
    const open = await api.task({ title: uniqueTitle('Open') });
    const done = await api.task({ title: uniqueTitle('Done') });
    expect((await api.updateTask(done.id, { done: true })).status()).toBe(200);
    await page.goto('/tasks.html');
    const filters = page.getByRole('group', { name: 'Filter tasks' });
    const rows = page.getByTestId('task-item');

    for (const [index, selected] of ['All', 'Open', 'Done', 'All'].entries()) {
      if (index > 0) await filters.getByRole('button', { name: selected, exact: true }).click();

      for (const name of ['All', 'Open', 'Done']) {
        await expect(filters.getByRole('button', { name, exact: true }))
          .toHaveAttribute('aria-pressed', String(name === selected));
      }
      await expect(rows).toHaveCount(selected === 'All' ? 2 : 1);
      await expect(rows.filter({ hasText: open.title })).toHaveCount(selected === 'Done' ? 0 : 1);
      await expect(rows.filter({ hasText: done.title })).toHaveCount(selected === 'Open' ? 0 : 1);
    }
  });
});
