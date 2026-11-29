import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-01 · A05:2025 · CWE-89] search text cannot change the SQL query', async ({
  detects,
  freshUser: victim,
  anonApi: attacker,
}) => {
  detects('SEC-01');
  const secret = await victim.api.task({ title: uniqueTitle('Victim secret') });
  await attacker.signUp(buildUser());

  // First the consequence that matters: no payload returns another user's data.
  // Different payloads fit different query shapes; a broken query (500) is skipped here.
  const statuses: Record<string, number> = {};
  for (const q of ["' OR 1=1 --", "') > 0 OR 1=1 --", "') > 0) OR 1=1 --"]) {
    const response = await attacker.listTasks({ q });
    statuses[q] = response.status();
    if (response.status() !== 200) continue;
    const ids = (await response.json()).tasks.map((t: { id: string }) => t.id);
    expect(ids, `payload ${q} must not return other users' tasks`).not.toContain(secret.id);
  }

  // Then the symptom: with a parameterised query any search text is plain text.
  statuses["'"] = (await attacker.listTasks({ q: "'" })).status();
  expect(statuses, 'every search text, including a lone quote, is answered with 200').toEqual({
    "' OR 1=1 --": 200,
    "') > 0 OR 1=1 --": 200,
    "') > 0) OR 1=1 --": 200,
    "'": 200,
  });
});
