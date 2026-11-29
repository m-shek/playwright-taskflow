import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// R-09: forms could be submitted before the page script attached its handlers.
// The browser then sent a native GET to the same page: the typed text landed in
// the address bar and history, and nothing was saved. Found through a flaky test.
test.use({ storageState: { cookies: [], origins: [] } });

// Two start-up windows: every page waits for its script module (/api.js); the task
// list also waits for /api/health before it attaches the form handlers.
for (const { path, button, hold } of [
  { path: '/', button: 'Log in', hold: '**/api.js' },
  { path: '/register.html', button: 'Create account', hold: '**/api.js' },
  { path: '/tasks.html', button: 'Add task', hold: '**/api.js' },
  { path: '/tasks.html', button: 'Add task', hold: '**/api/health' },
  { path: '/tasks.html', button: 'Search', hold: '**/api/health' },
]) {
  test(`[R-09] "${button}" on ${path} stays disabled while ${hold.slice(3)} is loading`, async ({
    page,
    freshUser: { api },
    signIn,
  }) => {
    if (path === '/tasks.html') await signIn(page, api.authToken!);
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(hold, async (route) => {
      await held;
      await route.continue();
    });

    // Module scripts delay DOMContentLoaded and load, so only wait for the navigation to commit.
    await page.goto(path, { waitUntil: 'commit' });

    await expect(page.getByRole('button', { name: button, exact: true })).toBeDisabled();
    release();
    await expect(page.getByRole('button', { name: button, exact: true })).toBeEnabled();
  });
}

test('[R-09] text typed while the page starts is saved, not sent in the address', async ({ page, freshUser: { api }, signIn }) => {
  await signIn(page, api.authToken!);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/health', async (route) => {
    await held;
    await route.continue();
  });
  const title = uniqueTitle('Typed early');
  await page.goto('/tasks.html');
  await page.getByLabel('Title', { exact: true }).fill(title);

  // The click waits for the button to become enabled; release the start-up request meanwhile.
  const clicking = page.getByRole('button', { name: 'Add task' }).click();
  release();
  await clicking;

  await expect(page.getByTestId('task-item').filter({ hasText: title })).toBeVisible();
  expect(new URL(page.url()).searchParams.has('title'), 'the title must not appear in the address').toBe(false);
});
