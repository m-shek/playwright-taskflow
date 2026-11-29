import { test as setup, expect } from '@playwright/test';
import { ApiClient } from '../playwright-utils/api-client';
import { AUTH_FILE } from '../playwright-utils/fixtures';
import { buildUser } from '../playwright-utils/test-data';

// Creates one user through the API, logs in through the UI once and saves the
// browser state. UI tests reuse it instead of logging in before every test.
setup('authenticate', async ({ page, request }) => {
  const user = buildUser();
  const response = await new ApiClient(request).register(user);
  expect(response.status()).toBe(201);

  await page.goto('/');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByText(`Signed in as ${user.username}`)).toBeVisible();
  await page.context().storageState({ path: AUTH_FILE });
});
