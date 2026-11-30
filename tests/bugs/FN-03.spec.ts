import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Late evening in Los Angeles is already the next day in UTC.
test.use({ timezoneId: 'America/Los_Angeles' });

test('[FN-03 · dates and time zones] a task due today is not overdue late in the evening', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-03');
  const dueToday = await api.task({ title: uniqueTitle('Due today'), due: '2030-06-15' });
  const dueYesterday = await api.task({ title: uniqueTitle('Due yesterday'), due: '2030-06-14' });
  // 22:30 on 15 June in Los Angeles (UTC-7 in summer) = 05:30 on 16 June in UTC.
  await page.clock.setFixedTime(new Date('2030-06-16T05:30:00Z'));
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const row = (title: string) => page.getByTestId('task-item').filter({ hasText: title });
  await expect(row(dueYesterday.title)).toContainText('Overdue');
  await expect(row(dueToday.title)).toContainText('Due 2030-06-15');
  await expect(row(dueToday.title), 'FR-17.2: due today in the user time zone is not overdue').not.toContainText('Overdue');
});
