import { test, expect } from '../../playwright-utils/fixtures';

// R-13: the task list waits for /api/health before it attaches the input handlers
// of its counters. Text typed during that wait never reached the counter: it kept
// showing "0 / ..." until the next keystroke.
// Historical finding: main now recounts both fields in restoreDraft(). This test
// preserves coverage without adding the obsolete counter calls from the old branch.
// The task page has the same order, but its comment form stays hidden until the
// task is loaded, so nothing can be typed there early.

/** Holds /api/health until release() is called. */
async function holdHealth(page: import('@playwright/test').Page) {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/health', async (route) => {
    await held;
    await route.continue();
  });
  return release;
}

test('[R-13] title and tags typed while the task list starts are counted', async ({ page, freshUser: { api }, signIn }) => {
  await signIn(page, api.authToken!);
  const release = await holdHealth(page);
  await page.goto('/tasks.html');

  await page.getByLabel('Title', { exact: true }).fill('Ä'.repeat(101));
  await page.getByLabel('Tags').fill('🇰🇿'.repeat(21));
  release();

  await expect(page.getByTestId('title-counter')).toHaveText('101 / 100');
  await expect(page.getByTestId('tags-counter')).toHaveText('1 / 5 tags; 21 / 20 characters per tag');
});
