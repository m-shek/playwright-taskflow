import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, decodeJwt, forgeJwt } from '../../playwright-utils/api-client';
import { buildUser } from '../../playwright-utils/test-data';

test('[SEC-10a · A04:2025 · API2:2023 · CWE-347] an unsigned token (alg "none") is rejected', async ({
  detects,
  freshUser: { api: attacker },
  request,
}) => {
  detects('SEC-10a');
  const victim = new ApiClient(request);
  await victim.signUp(buildUser());
  const victimId = await victim.myId();

  // The attacker keeps their own live session (jti) but claims to be the victim and drops the signature.
  const { claims } = decodeJwt(attacker.authToken!);
  const forged = forgeJwt({ alg: 'none', typ: 'JWT' }, { ...claims, sub: victimId });
  const response = await request.get('/api/me', { headers: { Authorization: `Bearer ${forged}` } });

  expect(response.status(), 'an unsigned token must not authenticate anyone').toBe(401);
});
