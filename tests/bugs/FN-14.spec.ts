import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle, dueText } from '../../playwright-utils/test-data';

// Summer time starts in the EU on Sunday 31 March 2030: that day has 23 hours.
// Real case: Laravel #61806 (2026) — scheduling broke on a UTC-offset change in Europe/Berlin.
test.use({ timezoneId: 'Europe/Berlin' });

test('[FN-14 · daylight saving time] "in N days" counts calendar days across the DST change', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-14');
  const before = await api.task({ title: uniqueTitle('Before DST'), due: '2030-03-28' });
  const across = await api.task({ title: uniqueTitle('Across DST'), due: '2030-04-02' });
  // Saturday 30 March 2030, 10:00 in Berlin.
  await page.clock.setFixedTime(new Date('2030-03-30T09:00:00Z'));
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const row = (title: string) => page.getByTestId('task-item').filter({ hasText: title });
  await expect(row(before.title)).toContainText('Overdue');
  await expect(row(across.title), 'FR-17.4: 30 March → 2 April is 3 calendar days').toContainText(`${dueText('2030-04-02')} · in 3 days`);
});
