import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueId } from '../../playwright-utils/test-data';

test('[SEC-11b · A07:2025 · API2:2023 · CWE-204] password reset answers the same for known and unknown e-mails', async ({
  detects,
  freshUser: { user, api },
}) => {
  detects('SEC-11b');
  const known = await api.requestReset(user.email);
  const unknown = await api.requestReset(`nobody-${uniqueId()}@example.test`);

  // Any difference lets an outsider check which e-mails have accounts.
  expect({ status: unknown.status(), body: await unknown.json() }).toEqual({
    status: known.status(),
    body: await known.json(),
  });
  expect(known.status()).toBe(202);
});
