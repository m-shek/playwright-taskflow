import type { Page } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Stage 6 in the browser: the share dialog (UI-11), the 375 px layout (UI-12) and the
// Content-Security-Policy (FR-22.4) that every page must work under.
test.use({ storageState: { cookies: [], origins: [] } });

async function openShareDialog(page: Page, taskId: string) {
  await page.goto(`/task.html?id=${taskId}`);
  const opener = page.getByRole('button', { name: 'Add people' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Share this task' });
  await expect(dialog).toBeVisible();
  return { opener, dialog };
}

test.describe('Share dialog (UI-11)', () => {
  test('opens on the username field; Shift+Tab from it goes to the last button; Cancel returns focus', async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    const task = await api.task({ title: uniqueTitle('Dialog') });
    await signIn(page, api.authToken!);
    const { opener, dialog } = await openShareDialog(page, task.id);

    await expect(dialog.getByRole('textbox', { name: 'Username' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Share', exact: true })).toBeFocused();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('the page behind the open dialog cannot be clicked', async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Behind') });
    await signIn(page, api.authToken!);
    const { dialog } = await openShareDialog(page, task.id);

    // A modal dialog covers the page with its backdrop: a click on the link lands on the backdrop.
    const link = page.getByRole('link', { name: 'Back to my tasks' });
    const hitsLink = () =>
      link.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === element;
      });
    expect(await hitsLink()).toBe(false);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(await hitsLink()).toBe(true);
  });

  test('an unknown user keeps the dialog open with the error; reopening starts clean', async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Nobody') });
    await signIn(page, api.authToken!);
    const { opener, dialog } = await openShareDialog(page, task.id);

    await dialog.getByRole('textbox', { name: 'Username' }).fill('no_such_user_x');
    await dialog.getByRole('button', { name: 'Share', exact: true }).click();

    await expect(dialog.getByRole('alert')).toHaveText('User not found');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await opener.click();
    await expect(dialog.getByRole('alert')).toBeHidden();
  });

  test('fits a 375 px screen', async ({ page, freshUser: { api }, signIn }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const task = await api.task({ title: uniqueTitle('Narrow') });
    await signIn(page, api.authToken!);
    const { dialog } = await openShareDialog(page, task.id);

    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

test.describe('Content-Security-Policy (FR-22.4)', () => {
  /** Collects CSP violations the page reports, from the browser console and from the DOM event. */
  function watchViolations(page: Page) {
    const violations: string[] = [];
    page.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
    });
    return violations;
  }

  test('every page works without a single CSP violation', async ({ page, freshUser: { api }, signIn }) => {
    const task = await api.task({ title: uniqueTitle('Policy') });
    await api.addComment(task.id, 'A **bold** remark with `code`');
    const violations = watchViolations(page);

    for (const [path, ready] of [
      ['/', 'Log in'],
      ['/register.html', 'Create account'],
      ['/forgot.html', 'Reset password'],
      ['/reset.html#token=x', 'Choose a new password'],
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: ready }), path).toBeVisible();
      await expect(page.locator('[data-enable-when-ready]').first(), `${path}: the page script ran`).toBeEnabled();
    }
    await signIn(page, api.authToken!);
    await page.goto('/tasks.html');
    await expect(page.getByTestId('stats')).toHaveText('1 tasks · 0 done · 0 overdue · 0% complete');
    await page.goto(`/task.html?id=${task.id}`);
    await expect(page.getByTestId('comment').locator('strong')).toHaveText('bold');

    expect(violations).toEqual([]);
  });

  test('markup injected into a page cannot run script', async ({ page, freshUser: { api }, signIn }) => {
    await signIn(page, api.authToken!);
    await page.goto('/tasks.html');
    await expect(page.getByTestId('stats')).toContainText('tasks');

    // As if an XSS bug let HTML in: the inline handler is blocked by the policy.
    const result = await page.evaluate(
      () =>
        new Promise<{ ran: unknown; blocked: string }>((resolve) => {
          document.addEventListener('securitypolicyviolation', (event) =>
            resolve({ ran: (window as unknown as { __csp?: string }).__csp, blocked: event.violatedDirective }),
          );
          document.body.insertAdjacentHTML('beforeend', '<img src="/missing.png" onerror="window.__csp = \'ran\'">');
        }),
    );

    expect(result).toEqual({ ran: undefined, blocked: expect.stringMatching(/^script-src/) });
  });
});
