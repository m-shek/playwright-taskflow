import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, decodeJwt, forgeJwt } from '../../playwright-utils/api-client';
import { buildUser } from '../../playwright-utils/test-data';

test('[SEC-10b · A04:2025 · API2:2023 · CWE-321] a token signed with a guessable key ("secret") is rejected', async ({
  detects,
  freshUser: { api: attacker },
  request,
}) => {
  detects('SEC-10b');
  const victim = new ApiClient(request);
  await victim.signUp(buildUser());
  const victimId = await victim.myId();

  // A correctly formed HS256 token for the victim, signed with the classic default key.
  const { claims } = decodeJwt(attacker.authToken!);
  const forged = forgeJwt({ alg: 'HS256', typ: 'JWT' }, { ...claims, sub: victimId }, 'secret');
  const response = await request.get('/api/me', { headers: { Authorization: `Bearer ${forged}` } });

  expect(response.status(), 'only the server key may sign tokens').toBe(401);
});
