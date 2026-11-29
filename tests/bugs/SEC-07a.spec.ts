import { test, expect } from '../../playwright-utils/fixtures';
import { STAND_PORT } from '../../playwright-utils/stand';
import { uniqueId } from '../../playwright-utils/test-data';

test('[SEC-07a · A01:2025 · API7:2023 · CWE-918] the avatar fetcher does not reach internal addresses', async ({
  detects,
  freshUser: { api },
  request,
}) => {
  detects('SEC-07a');
  // An "internal service" on loopback that records every request it gets. Through the name
  // "localhost" it is not the trusted test-stand origin, so only a public-address check stops it.
  const probe = uniqueId();
  const response = await api.setAvatar(`http://localhost:${STAND_PORT}/probe/${probe}.png`);

  expect(response.status(), 'an internal address must be refused').toBe(422);
  const { hits } = await (await request.get(`http://127.0.0.1:${STAND_PORT}/probes/${probe}`)).json();
  expect(hits, 'the server must not even send the request').toBe(0);
});
