import { existsSync } from 'node:fs';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { startServer } from '../../playwright-utils/server-process';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// FR-10.2: where the data lives. Every other test runs on the default in-memory database; these
// start a private server, stop it and start it again on the same settings.

type Server = Awaited<ReturnType<typeof startServer>>;

/** Runs `body` against a fresh server with `env`, then stops the server and disposes the client. */
async function withServer<T>(playwright: PlaywrightWorkerArgs['playwright'], env: Record<string, string>, body: (request: APIRequestContext, server: Server) => Promise<T>) {
  const server = await startServer(env);
  const request = await playwright.request.newContext({ baseURL: server.url });
  try {
    return await body(request, server);
  } finally {
    await request.dispose();
    await server.stop();
  }
}

test.describe('Storage across a restart (FR-10.2)', () => {
  test('with DB_PATH and UPLOAD_DIR, accounts, tasks and files are still there after a restart', { tag: '@FR-10.2' }, async ({ playwright }) => {
    const env = { DB_PATH: test.info().outputPath('taskflow.db'), UPLOAD_DIR: test.info().outputPath('uploads') };
    const user = buildUser();

    const before = await withServer(playwright, env, async (request) => {
      const api = new ApiClient(request);
      await api.signUp(user);
      const task = await api.task({ title: uniqueTitle('Kept'), tags: ['storage'], priority: 'high', due: '2099-12-31' });
      const file = await api.attachment(task.id, 'notes.txt', 'Survives a restart');
      return { task, file };
    });
    expect(existsSync(env.DB_PATH)).toBe(true);

    await withServer(playwright, env, async (request) => {
      const api = new ApiClient(request);
      const login = await api.login(user.email, user.password);
      expect(login.status()).toBe(200);
      const signedIn = new ApiClient(request, (await login.json()).token);

      const task = await signedIn.getTask(before.task.id);
      expect(task.status()).toBe(200);
      expect((await task.json()).task).toMatchObject({ title: before.task.title, tags: ['storage'], priority: 'high', due: '2099-12-31', done: false });
      const download = await signedIn.download(before.task.id, before.file.id);
      expect(download.status()).toBe(200);
      expect(await download.text()).toBe('Survives a restart');
    });
  });

  test('with DB_PATH but the default upload folder, a file from the previous run answers 404, not an error', { tag: '@FR-10.2' }, async ({ playwright }) => {
    // Without UPLOAD_DIR every run gets a fresh upload folder (app/files.js): the record survives, the file does not.
    const env = { DB_PATH: test.info().outputPath('taskflow.db') };
    const user = buildUser();

    const before = await withServer(playwright, env, async (request) => {
      const api = new ApiClient(request);
      await api.signUp(user);
      const task = await api.task({ title: uniqueTitle('File left behind') });
      return { task, file: await api.attachment(task.id, 'old.txt', 'Written by the first run') };
    });

    await withServer(playwright, env, async (request) => {
      const api = new ApiClient(request);
      const login = await api.login(user.email, user.password);
      expect(login.status()).toBe(200);
      const signedIn = new ApiClient(request, (await login.json()).token);

      const list = await signedIn.attachments(before.task.id);
      expect((await list.json()).attachments).toEqual([expect.objectContaining({ id: before.file.id, name: 'old.txt' })]);
      const download = await signedIn.download(before.task.id, before.file.id);
      expect(download.status()).toBe(404);
      expect((await download.json()).error.message).toBe('File not found');
    });
  });

  test('without DB_PATH the database is in memory: nothing is left after a restart', { tag: '@FR-10.2' }, async ({ playwright }) => {
    test.skip(Boolean(process.env.DB_PATH), 'DB_PATH is set for the whole run');
    const user = buildUser();
    await withServer(playwright, {}, async (request) => {
      await new ApiClient(request).signUp(user);
    });

    await withServer(playwright, {}, async (request) => {
      const login = await new ApiClient(request).login(user.email, user.password);
      expect(login.status()).toBe(401);
      expect((await login.json()).error.message).toBe('Invalid email or password');
    });
  });
});
