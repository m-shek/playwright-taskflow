import { test, expect } from '../../playwright-utils/fixtures';
import { STAND_ORIGIN } from '../../playwright-utils/stand';

test('[SEC-07b · A08:2025 · API10:2023 · CWE-345] an HTML page labelled image/png is not accepted as an avatar', async ({
  detects,
  freshUser: { api },
}) => {
  detects('SEC-07b');
  // The remote server controls its Content-Type header; only the bytes tell the real type.
  const response = await api.setAvatar(`${STAND_ORIGIN}/fake.png`);

  expect(response.status()).toBe(422);
  expect((await (await api.me()).json()).user.avatar, 'nothing is stored').toBeNull();
});
