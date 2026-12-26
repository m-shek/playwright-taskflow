import { request as httpRequest } from 'node:http';
import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';
import { csvRecords } from '../../playwright-utils/csv';

// Expect: 100-continue acknowledges that the server received the headers. Keep
// the body pending while another request changes authorization; no timed sleeps.
async function pendingWrite(baseURL: string, path: string, token: string, method: string) {
  const req = httpRequest(new URL(path, baseURL), {
    method, headers: { Authorization: `Bearer ${token}`, Expect: '100-continue', 'Content-Type': 'application/json' },
  });
  const response = new Promise<number>((resolve, reject) => {
    req.on('response', (res) => { res.resume(); res.on('end', () => resolve(res.statusCode!)); });
    req.on('error', reject);
  });
  const ready = new Promise<void>((resolve, reject) => { req.once('continue', resolve); req.once('error', reject); });
  req.flushHeaders();
  await ready;
  return { req, response };
}

for (const change of ['revoke', 'downgrade', 'block', 'delete'] as const) {
  test(`a pending PATCH respects ${change} before committing`, async ({ freshUser: owner, anonApi: editor, adminApi, baseURL }) => {
    const user = buildUser();
    await editor.signUp(user);
    const id = await editor.myId();
    const task = await owner.api.task({ title: uniqueTitle() });
    expect((await owner.api.share(task.id, user.username, 'editor')).status()).toBe(201);
    expect((await editor.getTask(task.id)).status()).toBe(200);
    const pending = await pendingWrite(baseURL!, `/api/tasks/${task.id}`, editor.authToken!, 'PATCH');
    try {
      if (change === 'revoke') expect((await owner.api.revoke(task.id, id)).status()).toBe(204);
      if (change === 'downgrade') expect((await owner.api.share(task.id, user.username, 'viewer')).status()).toBe(200);
      if (change === 'block') expect((await adminApi.blockUser(id)).status()).toBe(204);
      if (change === 'delete') expect((await owner.api.deleteTask(task.id)).status()).toBe(204);
      pending.req.end(JSON.stringify({ title: 'Unauthorized overwrite' }));
      expect(await pending.response).toBe(change === 'block' ? 401 : change === 'downgrade' ? 403 : 404);
      const read = await owner.api.getTask(task.id);
      if (change === 'delete') expect(read.status()).toBe(404);
      else expect((await read.json()).task).toEqual(task);
    } finally { pending.req.destroy(); }
  });
}

test('a pending comment cannot be posted after access is revoked', async ({ freshUser: owner, anonApi: viewer, baseURL }) => {
  const user = buildUser();
  await viewer.signUp(user);
  const task = await owner.api.task({ title: uniqueTitle() });
  await owner.api.share(task.id, user.username, 'viewer');
  const pending = await pendingWrite(baseURL!, `/api/tasks/${task.id}/comments`, viewer.authToken!, 'POST');
  try {
    expect((await owner.api.revoke(task.id, await viewer.myId())).status()).toBe(204);
    pending.req.end(JSON.stringify({ body: 'Revoked author' }));
    expect(await pending.response).toBe(404);
    expect((await (await owner.api.comments(task.id)).json()).comments).toEqual([]);
  } finally { pending.req.destroy(); }
});

test('an invisible display name still has a raw length limit', { tag: ['@FR-5.2', '@FR-5.3'] }, async ({ freshUser: { api } }) => {
  for (const length of [41, 401]) {
    const response = await api.updateMe({ displayName: '\u200b'.repeat(length) });
    expect(response.status()).toBe(422);
  }
  expect((await (await api.me()).json()).user.displayName).toBe('');
});

// Review of 2026-12: characters that reorder or hide text in names (FR-13.1).
// "‮" turns "abc‮txt.exe" into what reads as "abcexe.txt"; "\u0085" is a C1 line break.
const unsafeNames: [string, string][] = [
  ['a right-to-left override', 'evil‮txt'],
  ['a left-to-right isolate', 'name⁦x'],
  ['an Arabic letter mark', 'name؜x'],
  ['a C1 control (NEL)', 'abc\u0085def'],
];
test.describe('Names refuse control and text-direction characters (FR-13.1)', () => {
  for (const [what, name] of unsafeNames) {
    test(`a username with ${what} is refused`, async ({ anonApi }) => {
      const response = await anonApi.register(buildUser({ username: name }));
      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('username');
    });

    test(`a display name with ${what} is refused`, async ({ freshUser: { api } }) => {
      const response = await api.updateMe({ displayName: name });
      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('displayName');
    });

    test(`a file name with ${what} is refused`, async ({ freshUser: { api } }) => {
      const task = await api.task({ title: uniqueTitle('Files') });
      const response = await api.upload(task.id, `${name}.txt`, 'text');
      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('name');
    });
  }

  test('ordinary right-to-left text is still a valid display name', async ({ freshUser: { api } }) => {
    expect((await api.updateMe({ displayName: 'שלום עולם' })).status()).toBe(200);
  });
});

test.describe('Downloads are not cached (FR-16.3)', () => {
  test('an attachment download says private, no-store', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });
    const attachment = await api.attachment(task.id, 'notes.txt', 'secret notes');
    expect((await api.download(task.id, attachment.id)).headers()['cache-control']).toBe('private, no-store');
  });

  test('the CSV export says private, no-store', async ({ freshUser: { api } }) => {
    await api.task({ title: uniqueTitle('Exported') });
    expect((await api.exportCsv()).headers()['cache-control']).toBe('private, no-store');
  });
});

test('CSV preserves cell boundaries and neutralizes formulas after leading controls are trimmed', async ({ freshUser: { api } }) => {
  const titles = ['\t=1+1', '\r@SUM(1)', '\n+1', 'normal\r\n=1+1', '"quoted",=1+1'];
  for (const title of titles) await api.task({ title, tags: ['\t=tag', 'normal\r\n@tag'] });
  const records = csvRecords(await (await api.exportCsv()).text());
  expect(records).toHaveLength(titles.length);
  expect(records.map((r) => r.title).sort()).toEqual(["'=1+1", "'@SUM(1)", "'+1", 'normal\r\n=1+1', '"quoted",=1+1'].sort());
  for (const record of records) expect(record.tags).toBe("'=tag;normal\r\n@tag");
});
