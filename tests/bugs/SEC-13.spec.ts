import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-13 · A01:2025 · CWE-601] after login ?next= cannot send the user to another site', async ({
  detects,
  freshUser: { user },
  page,
  baseURL,
}) => {
  detects('SEC-13');
  // The external site is never contacted: any request to it is answered locally and recorded.
  const external: string[] = [];
  await page.route((url) => url.hostname === 'evil.example', async (route) => {
    external.push(route.request().url());
    await route.fulfill({ contentType: 'text/html', body: '<h1>Phishing page</h1>' });
  });

  await page.goto(`/?next=${encodeURIComponent('https://evil.example/login')}`);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page).toHaveURL(`${baseURL}/tasks.html`);
  expect(external, 'no navigation to the external site').toEqual([]);
});
