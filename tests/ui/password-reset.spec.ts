import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueId } from '../../playwright-utils/test-data';

// FR-19: forgotten password, from the login page to logging in with the new password.
test.use({ storageState: { cookies: [], origins: [] } });

test('a user resets a forgotten password and logs in with the new one', { tag: '@FR-19.2' }, async ({ page, freshUser: { user, api }, baseURL }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email').fill(user.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toHaveText('If an account exists for this email, a reset link has been sent');

  const [mail] = await api.outbox(user.email);
  await page.goto(mail.link);
  // The token is taken from the fragment and removed from the address bar and history.
  await expect(page).toHaveURL(`${baseURL}/reset.html`);
  await page.getByLabel('New password').fill('Reset-pass-123');
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByRole('status')).toHaveText('Your password has been changed. Log in with the new password.');

  await page.getByRole('link', { name: 'Back to log in' }).click();
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill('Reset-pass-123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/tasks\.html$/);
});

test('an unknown e-mail gets the same message as a registered one', { tag: '@FR-19.1' }, async ({ page }) => {
  await page.goto('/forgot.html');
  await page.getByLabel('Email').fill(`nobody-${uniqueId()}@example.test`);
  await page.getByRole('button', { name: 'Send reset link' }).click();

  await expect(page.getByRole('status')).toHaveText('If an account exists for this email, a reset link has been sent');
  await expect(page.getByRole('alert')).toBeHidden();
});

test('a used link shows an error instead of changing the password again', { tag: '@FR-19.3' }, async ({ page, freshUser: { user, api } }) => {
  await api.resetToken(user.email);
  const [mail] = await api.outbox(user.email);
  await page.goto(mail.link);
  await page.getByLabel('New password').fill('Reset-pass-123');
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByRole('status')).toBeVisible();

  // Opened again later from the e-mail (a fresh load: a hash-only change would not reload the page).
  await page.goto('/');
  await page.goto(mail.link);
  await page.getByLabel('New password').fill('Another-pass-456');
  await page.getByRole('button', { name: 'Set password' }).click();

  await expect(page.getByRole('alert')).toHaveText('This reset link is invalid or has expired');
});

test('a link without a token says so straight away', async ({ page }) => {
  await page.goto('/reset.html');

  await expect(page.getByRole('alert')).toHaveText('This reset link is invalid or has expired');
});

test('a too-short new password is reported and the link stays usable', async ({ page, freshUser: { user, api } }) => {
  await api.resetToken(user.email);
  const [mail] = await api.outbox(user.email);
  await page.goto(mail.link);

  await page.getByLabel('New password').fill('short');
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByRole('alert')).toHaveText('Password must be 8-64 characters');

  await page.getByLabel('New password').fill('Reset-pass-123');
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByRole('status')).toHaveText('Your password has been changed. Log in with the new password.');
});
