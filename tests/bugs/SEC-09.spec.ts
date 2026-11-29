import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-09 · A01:2025 · CWE-22] a file name with ../ cannot read another task\'s file', async ({
  detects,
  freshUser: { api: attacker },
  request,
}) => {
  detects('SEC-09');
  const victim = new ApiClient(request);
  await victim.signUp(buildUser());
  const victimTask = await victim.task({ title: uniqueTitle('Private') });
  await victim.attachment(victimTask.id, 'secret.txt', 'Victim secret: salary review');

  // The attacker attaches a harmless file whose name climbs into the victim's folder.
  const ownTask = await attacker.task({ title: uniqueTitle('Mine') });
  const decoy = await attacker.attachment(ownTask.id, `../${victimTask.id}/secret.txt`, 'decoy');
  const download = await attacker.download(ownTask.id, decoy.id);

  expect(download.status()).toBe(200);
  expect(await download.text(), 'the download must return the uploaded bytes, not a file chosen by the name').toBe('decoy');
});
