import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

test.describe('Server: routing', () => {
  for (const authenticated of [false, true]) {
    test(`unknown API route ${authenticated ? 'with' : 'without'} authentication`, async ({ request, anonApi }) => {
      const headers: Record<string, string> = authenticated
        ? { Authorization: `Bearer ${await anonApi.signUp(buildUser())}` }
        : {};

      const response = await request.get(`/api/missing-${uniqueId()}`, { headers });

      // Authentication precedes routing for non-public API endpoints.
      expect(response.status()).toBe(authenticated ? 404 : 401);
      expect(await response.json()).toEqual({
        error: { message: authenticated ? 'Not found' : 'Authentication required' },
      });
    });
  }

  test('unsupported task methods return 404 and leave stored tasks unchanged', async ({ request, anonApi }) => {
    const token = await anonApi.signUp(buildUser());
    const task = await anonApi.task({ title: `Original ${uniqueId()}` });
    const headers = { Authorization: `Bearer ${token}` };

    for (const path of ['/api/tasks', `/api/tasks/${task.id}`]) {
      const response = await request.put(path, { headers, data: { title: 'Replaced' } });
      expect(response.status()).toBe(404);
      expect(await response.json()).toEqual({ error: { message: 'Not found' } });
    }

    expect((await (await anonApi.listTasks()).json()).tasks).toEqual([task]);
    expect((await (await anonApi.getTask(task.id)).json()).task).toEqual(task);
  });
});

test.describe('Server: static files', { tag: '@NFR-2' }, () => {
  test('serves public JavaScript with its content type', async ({ request }) => {
    const response = await request.get('/api.js');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('text/javascript; charset=utf-8');
    expect(await response.text()).toContain('export async function api(');
  });

  for (const path of ['/../server.js', '/%2e%2e/server.js', '/..%2fserver.js', '/..%5cserver.js']) {
    test(`does not serve app/server.js through ${path}`, async ({ baseURL }) => {
      // Send the raw request target: URL-based clients normalise dot segments
      // before transmission, so a traversal test using request.get can be vacuous.
      const origin = new URL(baseURL!);
      const send = origin.protocol === 'https:' ? httpsRequest : httpRequest;

      const response = await new Promise<{ status: number | undefined; body: string }>((resolve, reject) => {
        const req = send({ protocol: origin.protocol, hostname: origin.hostname, port: origin.port, path }, (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('error', reject);
          res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
        });
        req.on('error', reject);
        req.end();
      });

      expect(response.status).toBe(404);
      expect(response.body).toBe('Not found');
    });
  }
});

test.describe('Server: request body limit', { tag: '@NFR-3' }, () => {
  for (const { bytes, character, status } of [
    { bytes: 100_000, character: 'x', status: 201 },
    { bytes: 100_001, character: 'x', status: 413 },
    { bytes: 100_002, character: 'я', status: 413 },
  ]) {
    test(`${bytes}-byte ${character === 'x' ? 'ASCII' : 'UTF-8'} JSON returns ${status}`, async ({ request, anonApi }) => {
      const user = buildUser();
      const overhead = Buffer.byteLength(JSON.stringify({ ...user, padding: '' }));
      const available = bytes - overhead;
      const width = Buffer.byteLength(character);
      const padding = character.repeat(Math.floor(available / width)) + 'x'.repeat(available % width);
      const body = Buffer.from(JSON.stringify({ ...user, padding }));
      expect(body.byteLength).toBe(bytes);

      const response = await request.post('/api/users', {
        headers: { 'Content-Type': 'application/json' }, data: body,
      });

      expect(response.status()).toBe(status);
      if (status === 201) {
        expect((await response.json()).user).toMatchObject({ username: user.username, email: user.email });
      } else {
        expect(await response.json()).toEqual({ error: { message: 'Request body is too large' } });
        // Reject before creating an account, and keep the server usable.
        expect((await anonApi.login(user.email, user.password)).status()).toBe(401);
        expect((await anonApi.register(user)).status()).toBe(201);
      }
    });
  }
});
