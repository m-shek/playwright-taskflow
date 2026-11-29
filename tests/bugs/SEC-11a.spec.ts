import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-11a · A07:2025 · API4:2023 · CWE-307] the 6th failed login in a row is refused with 429', async ({
  detects,
  freshUser: { user, api },
}) => {
  detects('SEC-11a');
  const statuses: number[] = [];
  // Sequential on purpose: the order of attempts is what is being tested.
  for (let attempt = 1; attempt <= 6; attempt++) {
    statuses.push((await api.login(user.email, `Wrong-guess-${attempt}`)).status());
  }

  expect(statuses, 'five wrong passwords, then the lock (FR-21.1)').toEqual([401, 401, 401, 401, 401, 429]);
});
