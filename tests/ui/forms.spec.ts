import { test, expect, TOKEN_KEY } from '../../playwright-utils/fixtures';
import type { Page } from '@playwright/test';
import { uniqueTitle } from '../../playwright-utils/test-data';

/** Form fields (inside a <form>) that lack a non-empty <label for> pointing at them. */
async function unlabelledFields(page: Page) {
  return page.locator('form :is(input, select, textarea):not([type=hidden]):not([type=submit])').evaluateAll((fields) =>
    fields
      .filter((field) => {
        const label = field.id ? document.querySelector(`label[for="${CSS.escape(field.id)}"]`) : null;
        return !label || !label.textContent?.trim();
      })
      .map((field) => field.outerHTML.slice(0, 80)),
  );
}

test.describe('Every form field has a label (UI-1, UI-10)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const path of ['/', '/register.html', '/forgot.html', '/reset.html?token=example']) {
    test(`on ${path.replace(/\?.*/, '')}`, { tag: ['@UI-1', '@UI-10'] }, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('form').first()).toBeVisible();

      expect(await unlabelledFields(page)).toEqual([]);
    });
  }

  test('on the task list and on a task page with its dialogs', { tag: ['@UI-1', '@UI-10'] }, async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Labels') });
    await signIn(page, api.authToken!);

    await page.goto('/tasks.html');
    await expect(page.getByRole('button', { name: 'Add task' })).toBeEnabled();
    expect(await unlabelledFields(page)).toEqual([]);

    // The share and attachment forms are in the page from the start, so closed dialogs are checked too.
    await page.goto(`/task.html?id=${task.id}`);
    await expect(page.getByRole('heading', { name: task.title })).toBeVisible();
    expect(await unlabelledFields(page)).toEqual([]);
  });
});

test.describe('An invalid stored session (FR-2.6)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('a token revoked by logout is removed and the user is sent to log in', { tag: '@FR-2.6' }, async ({ page, freshUser: { api }, signIn }) => {
    const token = api.authToken!;
    expect((await api.logout()).status()).toBe(204);
    await signIn(page, token);

    await page.goto('/tasks.html');

    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), TOKEN_KEY)).toBeNull();
  });
});
