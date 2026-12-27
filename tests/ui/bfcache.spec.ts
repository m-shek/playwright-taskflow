import type { Page } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// Playwright starts Chromium with the back/forward cache off, and the headless shell cannot use it at
// all. These tests run full Chromium with the cache on, so Back really restores the frozen page.
test.use({
  storageState: { cookies: [], origins: [] },
  channel: 'chromium',
  launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] },
});
test.skip(({ browserName }) => browserName !== 'chromium', 'Chromium-only setup: full Chromium with its back/forward cache switched on');

/** Logs every pageshow of the task list (from the cache or not) in sessionStorage, which outlives reloads. */
const trackRestore = (page: Page) =>
  page.addInitScript(() =>
    addEventListener('pageshow', (e) => {
      if (location.pathname !== '/tasks.html') return;
      const log = JSON.parse(sessionStorage.getItem('test:pageshow') ?? '[]');
      sessionStorage.setItem('test:pageshow', JSON.stringify([...log, e.persisted ? 'cache' : 'load']));
    }),
  );
const shows = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('test:pageshow') ?? '[]'));

test('Back restores the task page from the cache with the user’s own draft (UI-13)', async ({
  page,
  freshUser: { api },
  signIn,
}) => {
  const task = await api.task({ title: uniqueTitle('Cached') });
  await trackRestore(page);
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  await page.getByLabel('Title', { exact: true }).fill('Call the bank');
  await page.getByRole('link', { name: task.title }).click();
  await expect(page.getByRole('heading', { name: task.title })).toBeVisible();

  // The load event does not fire on a cache restore, so only the commit is awaited.
  await page.goBack({ waitUntil: 'commit' });
  await expect.poll(() => shows(page), 'the page must come from the back/forward cache').toEqual(['load', 'cache']);
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Call the bank');
});

test('a page restored from the cache after another user signed in is loaded again, without the old draft (UI-13)', async ({
  page,
  context,
  anonApi,
  freshUser: { api },
  signIn,
}) => {
  const next = buildUser();
  await anonApi.register(next);
  const task = await api.task({ title: uniqueTitle('Cached') });
  await trackRestore(page);
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  await page.getByLabel('Title', { exact: true }).fill('Private note for the lawyer');
  await page.getByRole('link', { name: task.title }).click();
  await expect(page.getByRole('heading', { name: task.title })).toBeVisible();

  // While the list sits in the cache, the user signs out in another tab and someone else signs in.
  const other = await context.newPage();
  await other.goto('/tasks.html');
  await other.getByRole('button', { name: 'Log out' }).click();
  await other.getByLabel('Email').fill(next.email);
  await other.getByLabel('Password').fill(next.password);
  await other.getByRole('button', { name: 'Log in' }).click();
  await expect(other.getByText(`Signed in as ${next.username}`)).toBeVisible();

  await page.goBack({ waitUntil: 'commit' });
  await expect(page.getByText(`Signed in as ${next.username}`)).toBeVisible();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
  // Shown from the cache first, then loaded again for the new user.
  await expect.poll(() => shows(page)).toEqual(['load', 'cache', 'load']);
});
