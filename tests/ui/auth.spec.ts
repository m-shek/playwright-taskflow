import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser } from '../../playwright-utils/test-data';

// These tests exercise sign-up, login and logout, so they start signed out.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Registration', () => {
  test('new user registers and lands on an empty task list', { tag: ['@FR-1.6', '@UI-5'] }, async ({ page }) => {
    const user = buildUser();

    await page.goto('/');
    await page.getByRole('link', { name: 'Create an account' }).click();
    await page.getByLabel('Username').fill(user.username);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/tasks\.html$/);
    await expect(page.getByText(`Signed in as ${user.username}`)).toBeVisible();
    await expect(page.getByText('No tasks yet')).toBeVisible();
  });

  test('shows the server validation message for a short username', { tag: ['@UI-2', '@UI-4'] }, async ({ page }) => {
    await page.goto('/register.html');
    await page.getByLabel('Username').fill('ab');
    await page.getByLabel('Email').fill(buildUser().email);
    await page.getByLabel('Password').fill('Secret-pass-1');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByRole('alert')).toHaveText('Username must be 3-20 characters');
    await expect(page).toHaveURL(/\/register\.html$/);
  });

  test('rejects an email that is already registered', { tag: ['@FR-1.5', '@UI-4'] }, async ({ page, anonApi }) => {
    const existing = buildUser();
    await anonApi.register(existing);

    await page.goto('/register.html');
    await page.getByLabel('Username').fill(buildUser().username);
    await page.getByLabel('Email').fill(existing.email);
    await page.getByLabel('Password').fill('Secret-pass-1');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByRole('alert')).toHaveText('Email is already registered');
  });
});

test.describe('Login and logout', () => {
  test('registered user logs in and logs out', { tag: ['@FR-2.1', '@FR-2.4'] }, async ({ page, anonApi }) => {
    const user = buildUser();
    await anonApi.register(user);

    await page.goto('/');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByText(`Signed in as ${user.username}`)).toBeVisible();

    await page.getByRole('button', { name: 'Log out' }).click();

    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await page.goto('/tasks.html');
    await expect(page).toHaveURL(/\/$/);
  });

  test('wrong password shows an error and keeps the user on the login page', { tag: ['@FR-2.2', '@UI-2'] }, async ({
    page,
    anonApi,
  }) => {
    const user = buildUser();
    await anonApi.register(user);

    await page.goto('/');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill('Wrong-pass-1');
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('signed-out visitor is redirected from the task list to login', { tag: '@FR-2.5' }, async ({ page }) => {
    await page.goto('/tasks.html');

    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });
});
