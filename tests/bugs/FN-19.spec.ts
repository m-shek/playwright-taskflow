import { test, expect } from '../../playwright-utils/fixtures';

test('[FN-19 · Unicode] a long title is shortened in the tab without cutting an emoji', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-19');
  // 👍🏽 is one visible character made of four UTF-16 units; it is the 30th character.
  const head = `${'a'.repeat(29)}👍🏽`;
  const task = await api.task({ title: `${head} and the rest of a long title` });
  await signIn(page, api.authToken!);

  await page.goto(`/task.html?id=${task.id}`);

  await expect(page.getByRole('heading', { name: task.title })).toBeVisible();
  await expect(page, 'UI-14: 30 visible characters, then "…"').toHaveTitle(`${head}… · TaskFlow`);
});
