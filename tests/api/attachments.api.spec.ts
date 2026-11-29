import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, FILES } from '../../playwright-utils/api-client';
import { startServer } from '../../playwright-utils/server-process';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// FR-16: task attachments. Types are checked by content, files are stored under generated
// names, and downloads are always attachments that the browser will not render.

const TYPES = {
  'diagram.png': ['image/png', FILES.png],
  'photo.jpg': ['image/jpeg', FILES.jpg],
  'photo.jpeg': ['image/jpeg', FILES.jpg],
  'spec.pdf': ['application/pdf', FILES.pdf],
  'notes.txt': ['text/plain; charset=utf-8', FILES.txt],
} as const;

/**
 * Starts an upload whose body is held back: the server has the headers (100-continue) but
 * not the file. `send()` releases the body; `status` resolves with the response status.
 */
async function heldUpload(baseURL: string, token: string, taskId: string, name: string, body: Buffer | string) {
  const req = httpRequest(new URL(`/api/tasks/${taskId}/attachments`, baseURL), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'X-Filename': name, Expect: '100-continue' },
  });
  const status = new Promise<number>((resolve, reject) => {
    req.on('response', (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode!));
    });
    req.on('error', reject);
  });
  const ready = once(req, 'continue');
  req.flushHeaders();
  await ready;
  return { send: () => req.end(body), status };
}

test.describe('Attachments: upload and download (FR-16.1, FR-16.3)', () => {
  for (const [name, [type, data]] of Object.entries(TYPES)) {
    test(`${name} round-trips byte for byte as a download`, async ({ freshUser: { api } }) => {
      const task = await api.task({ title: uniqueTitle('Files') });

      const attachment = await api.attachment(task.id, name, data);
      expect(attachment).toMatchObject({ name, type, size: data.length });

      const download = await api.download(task.id, attachment.id);
      expect(download.status()).toBe(200);
      expect(await download.body()).toEqual(data);
      expect(download.headers()).toMatchObject({
        'content-type': type,
        'content-disposition': `attachment; filename="${name}"; filename*=UTF-8''${name}`,
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
      });
    });
  }

  test('the list shows attachments in upload order', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });
    await api.attachment(task.id, 'first.txt', 'one');
    await api.attachment(task.id, 'second.txt', 'two');

    const { attachments } = await (await api.attachments(task.id)).json();

    expect(attachments.map((a: { name: string }) => a.name)).toEqual(['first.txt', 'second.txt']);
  });

  test('a non-ASCII name is kept exactly and sent with an ASCII fallback', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });
    const name = 'Отчёт "Q3" (финал) 👋.txt';
    const attachment = await api.attachment(task.id, name, 'report');

    expect(attachment.name).toBe(name);
    const disposition = (await api.download(task.id, attachment.id)).headers()['content-disposition'];
    expect(disposition).toMatch(/^attachment; filename="[\w.\- ]+"; filename\*=UTF-8''/);
    expect(decodeURIComponent(disposition.split("UTF-8''")[1])).toBe(name);
  });

  test('a name with folders is shown as given, but the download returns only its own bytes', async ({ freshUser: { api } }) => {
    // The secure counterpart of SEC-09: the stored file never depends on the client's name.
    const task = await api.task({ title: uniqueTitle('Files') });
    const attachment = await api.attachment(task.id, '../../../app/server.txt', 'harmless');

    const download = await api.download(task.id, attachment.id);

    expect(await download.text()).toBe('harmless');
    expect(download.headers()['content-disposition']).toContain('filename="server.txt"');
  });

  test('exactly 2 MB is accepted', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });

    expect((await api.upload(task.id, 'big.txt', Buffer.alloc(2_000_000, 'a'))).status()).toBe(201);
  });

  test('one byte over 2 MB is refused with 413', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });

    expect((await api.upload(task.id, 'big.txt', Buffer.alloc(2_000_001, 'a'))).status()).toBe(413);
    expect((await (await api.attachments(task.id)).json()).attachments).toEqual([]);
  });

  test('a task holds at most 10 attachments', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });
    for (let n = 1; n <= 10; n++) await api.attachment(task.id, `file-${n}.txt`, `${n}`);

    const eleventh = await api.upload(task.id, 'file-11.txt', '11');

    expect(eleventh.status()).toBe(422);
    expect((await eleventh.json()).error.message).toBe('A task can have at most 10 attachments');
  });

  test('parallel uploads cannot push a task past 10 attachments', async ({ freshUser: { api }, baseURL }) => {
    const task = await api.task({ title: uniqueTitle('Files') });
    for (let n = 1; n <= 9; n++) await api.attachment(task.id, `file-${n}.txt`, `${n}`);
    // Five uploads compete for the last slot; their bodies arrive together.
    const uploads = await Promise.all(
      [1, 2, 3, 4, 5].map((n) => heldUpload(baseURL!, api.authToken!, task.id, `last-${n}.txt`, Buffer.alloc(200_000, 'a'))),
    );

    for (const upload of uploads) upload.send();
    const statuses = await Promise.all(uploads.map((u) => u.status));

    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 422)).toHaveLength(4);
    expect((await (await api.attachments(task.id)).json()).attachments).toHaveLength(10);
  });
});

test.describe('Attachments: what is refused (FR-16.1)', () => {
  const refused: [string, string, Buffer | string, string][] = [
    ['an HTML page', 'page.html', '<script>alert(1)</script>', 'Allowed file types: png, jpg, pdf, txt'],
    ['an SVG image', 'logo.svg', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', 'Allowed file types: png, jpg, pdf, txt'],
    ['a program', 'setup.exe', 'MZ', 'Allowed file types: png, jpg, pdf, txt'],
    ['a name without an extension', 'README', 'text', 'Allowed file types: png, jpg, pdf, txt'],
    ['HTML named .png', 'image.png', '<html><script>alert(1)</script></html>', 'File content does not match its type'],
    ['HTML named .pdf', 'doc.pdf', '<html></html>', 'File content does not match its type'],
    ['a PNG named .jpg', 'photo.jpg', FILES.png, 'File content does not match its type'],
    ['a PNG named .txt', 'notes.txt', FILES.png, 'File content does not match its type'],
    ['a PDF named .txt', 'notes.txt', FILES.pdf, 'File content does not match its type'],
    ['text that is not UTF-8', 'notes.txt', Buffer.from([0xc3, 0x28, 0x61]), 'File content does not match its type'],
    ['an empty file', 'empty.txt', '', 'File is empty'],
  ];
  for (const [what, name, data, message] of refused) {
    test(`${what} is refused`, async ({ freshUser: { api } }) => {
      const task = await api.task({ title: uniqueTitle('Files') });

      const response = await api.upload(task.id, name, data);

      expect(response.status()).toBe(422);
      expect((await response.json()).error).toEqual({ message, field: 'file' });
      expect((await (await api.attachments(task.id)).json()).attachments).toEqual([]);
    });
  }

  const badNames: [string, string | null][] = [
    ['a missing name', null],
    ['a name with a line break', 'a%0Ab.txt'],
    ['a name with a NUL byte', 'a%00.txt'],
    ['broken percent-encoding', '%E0%A4%A.txt'],
    ['a name of 101 characters', `${'a'.repeat(97)}.txt`],
  ];
  for (const [what, header] of badNames) {
    test(`${what} is refused`, async ({ freshUser: { api }, request }) => {
      const task = await api.task({ title: uniqueTitle('Files') });
      const headers: Record<string, string> = { Authorization: `Bearer ${api.authToken}` };
      if (header !== null) headers['X-Filename'] = header;

      const response = await request.post(`/api/tasks/${task.id}/attachments`, { data: Buffer.from('text'), headers });

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('name');
    });
  }

  test('a name of exactly 100 characters is accepted', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });

    expect((await api.upload(task.id, `${'a'.repeat(96)}.txt`, 'text')).status()).toBe(201);
  });
});

test.describe('Attachments: who may do what', () => {
  async function sharedTask(owner: ApiClient, role: 'viewer' | 'editor', request: import('@playwright/test').APIRequestContext) {
    const guest = new ApiClient(request);
    const guestUser = buildUser();
    await guest.signUp(guestUser);
    const task = await owner.task({ title: uniqueTitle('Shared files') });
    expect((await owner.share(task.id, guestUser.username, role)).status()).toBe(201);
    return { task, guest };
  }

  test('a viewer can list and download, but not upload or delete', async ({ freshUser: { api: owner }, request }) => {
    const { task, guest } = await sharedTask(owner, 'viewer', request);
    const attachment = await owner.attachment(task.id, 'plan.txt', 'the plan');

    expect((await (await guest.attachments(task.id)).json()).attachments).toHaveLength(1);
    expect(await (await guest.download(task.id, attachment.id)).text()).toBe('the plan');
    expect((await guest.upload(task.id, 'mine.txt', 'x')).status()).toBe(403);
    expect((await guest.deleteAttachment(task.id, attachment.id)).status()).toBe(403);
    expect((await (await owner.attachments(task.id)).json()).attachments).toHaveLength(1);
  });

  test('an editor can upload and delete', async ({ freshUser: { api: owner }, request }) => {
    const { task, guest } = await sharedTask(owner, 'editor', request);

    const attachment = await guest.attachment(task.id, 'draft.txt', 'draft');
    expect((await guest.deleteAttachment(task.id, attachment.id)).status()).toBe(204);

    expect((await (await owner.attachments(task.id)).json()).attachments).toEqual([]);
  });

  test("a stranger cannot see, download, add or delete another user's attachments", async ({ freshUser: { api: owner }, request }) => {
    const stranger = new ApiClient(request);
    await stranger.signUp(buildUser());
    const task = await owner.task({ title: uniqueTitle('Private files') });
    const attachment = await owner.attachment(task.id, 'secret.txt', 'secret');

    const statuses = await Promise.all([
      stranger.attachments(task.id),
      stranger.download(task.id, attachment.id),
      stranger.upload(task.id, 'x.txt', 'x'),
      stranger.deleteAttachment(task.id, attachment.id),
    ]);

    expect(statuses.map((r) => r.status())).toEqual([404, 404, 404, 404]);
  });

  test("an attachment cannot be fetched through another task's address", async ({ freshUser: { api } }) => {
    const first = await api.task({ title: uniqueTitle('First') });
    const second = await api.task({ title: uniqueTitle('Second') });
    const attachment = await api.attachment(first.id, 'a.txt', 'a');

    expect((await api.download(second.id, attachment.id)).status()).toBe(404);
  });

  test('anonymous requests get 401', async ({ anonApi }) => {
    expect((await anonApi.attachments('any')).status()).toBe(401);
    expect((await anonApi.upload('any', 'a.txt', 'a')).status()).toBe(401);
  });

  test('deleting an attachment makes it unavailable', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Files') });
    const attachment = await api.attachment(task.id, 'gone.txt', 'gone');

    expect((await api.deleteAttachment(task.id, attachment.id)).status()).toBe(204);

    expect((await api.download(task.id, attachment.id)).status()).toBe(404);
    expect((await api.deleteAttachment(task.id, attachment.id)).status()).toBe(404);
  });

  test('access is checked again after a slow upload: a revoked editor adds nothing', async ({
    freshUser: { api: owner },
    request,
    baseURL,
  }) => {
    const { task, guest } = await sharedTask(owner, 'editor', request);
    const guestId = await guest.myId();
    const req = httpRequest(new URL(`/api/tasks/${task.id}/attachments`, baseURL), {
      method: 'POST',
      headers: { Authorization: `Bearer ${guest.authToken}`, 'X-Filename': 'late.txt', Expect: '100-continue' },
    });
    const status = new Promise<number>((resolve, reject) => {
      req.on('response', (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode!));
      });
      req.on('error', reject);
    });
    // The headers are in; the body has not started yet.
    const ready = once(req, 'continue');
    req.flushHeaders();
    await ready;

    expect((await owner.revoke(task.id, guestId)).status()).toBe(204);
    req.end('written after the revoke');

    expect(await status).toBe(404);
    expect((await (await owner.attachments(task.id)).json()).attachments).toEqual([]);
  });

});

test.describe('Attachment files on disk (FR-16.2)', () => {
  // A private server with a known upload folder, so the test can look at the files themselves.
  let dir: string;
  let server: Awaited<ReturnType<typeof startServer>>;
  let api: ApiClient;
  let context: APIRequestContext;

  test.beforeEach(async ({ playwright }) => {
    dir = await mkdtemp(join(tmpdir(), 'taskflow-uploads-'));
    server = await startServer({ UPLOAD_DIR: dir });
    context = await playwright.request.newContext({ baseURL: server.url });
    api = new ApiClient(context);
    await api.signUp(buildUser());
  });

  test.afterEach(async () => {
    await context.dispose();
    await server.stop();
    await rm(dir, { recursive: true, force: true });
  });

  test('files are stored under generated names, never under the client name', async () => {
    const task = await api.task({ title: uniqueTitle('Files') });
    await api.attachment(task.id, '../escape.txt', 'one');
    await api.attachment(task.id, 'notes.txt', 'two');

    const stored = await readdir(dir);

    expect(stored).toHaveLength(2);
    for (const name of stored) expect(name).toMatch(/^[0-9a-f-]{36}$/);
    expect(await readdir(join(dir, '..'))).not.toContain('escape.txt');
  });

  test('deleting an attachment or its task removes the files from disk', async () => {
    const task = await api.task({ title: uniqueTitle('Files') });
    const first = await api.attachment(task.id, 'a.txt', 'a');
    await api.attachment(task.id, 'b.txt', 'b');
    await api.attachment(task.id, 'c.txt', 'c');

    expect((await api.deleteAttachment(task.id, first.id)).status()).toBe(204);
    expect(await readdir(dir)).toHaveLength(2);

    expect((await api.deleteTask(task.id)).status()).toBe(204);
    expect(await readdir(dir)).toEqual([]);
  });

  test('a task deleted while files are being written leaves no error and no files behind', async () => {
    // The window is a few milliseconds of disk writes, so the race is run several times.
    const statuses: number[] = [];
    for (let round = 1; round <= 4; round++) {
      const task = await api.task({ title: uniqueTitle('Files') });
      const uploads = await Promise.all(
        Array.from({ length: 10 }, (_, n) => heldUpload(server.url, api.authToken!, task.id, `file-${n}.txt`, Buffer.alloc(50_000, 'b'))),
      );

      // All bodies arrive together. The first answer means the others are being written: delete the task right then.
      for (const upload of uploads) upload.send();
      await Promise.race(uploads.map((u) => u.status));
      expect((await api.deleteTask(task.id)).status()).toBe(204);
      statuses.push(...(await Promise.all(uploads.map((u) => u.status))));
    }

    expect(statuses.filter((s) => s !== 201 && s !== 404), 'every upload either finished before the delete or got 404').toEqual([]);
    expect(await readdir(dir)).toEqual([]);
  });
});
