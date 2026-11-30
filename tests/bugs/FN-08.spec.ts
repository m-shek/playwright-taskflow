import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-08 · WCAG 2.1.2, 2.4.3] the share dialog keeps focus inside, closes with Esc and returns focus', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-08');
  const task = await api.task({ title: uniqueTitle('Shared by keyboard') });
  await signIn(page, api.authToken!);
  await page.goto(`/task.html?id=${task.id}`);
  const opener = page.getByRole('button', { name: 'Add people' });

  await opener.click();

  const dialog = page.getByRole('dialog', { name: 'Share this task' });
  await expect(dialog.getByRole('textbox', { name: 'Username' })).toBeFocused();
  // UI-11: Tab and Shift+Tab go round inside the dialog (four controls), never back to the page.
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await dialog.evaluate((element) => element.contains(document.activeElement)), `focus after ${key}`).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});
