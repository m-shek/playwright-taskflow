import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle, dueText } from '../../playwright-utils/test-data';

// Tokyo is UTC+9 all year, so the moment below is 09:00 there with no DST in the way.
test.use({ storageState: { cookies: [], origins: [] }, timezoneId: 'Asia/Tokyo' });

test('[FN-32 · date arithmetic on instants] a task due tomorrow says "in 1 day" in the morning, not "today"', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-32');
  expect((await api.updateMe({ timeZone: 'Asia/Tokyo' })).status()).toBe(200);
  const tomorrow = await api.task({ title: uniqueTitle('Due tomorrow'), due: '2030-06-16' });
  // 15 June 2030, 09:00 in Tokyo: fifteen hours before the due date begins.
  await page.clock.setFixedTime(new Date('2030-06-15T00:00:00Z'));
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const due = page.getByTestId('task-item').filter({ hasText: tomorrow.title }).locator('.due');
  await expect(due, 'FR-17.7: days left depend on the calendar date, not the time of day').toHaveText(`${dueText('2030-06-16')} · in 1 day`);
});
