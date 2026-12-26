import { fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

test('newest task comes first even when creation timestamps tie', { tag: '@FR-3.7' }, async ({ playwright }) => {
  // Only this child server has a fixed timestamp. Port 0 and IPC readiness keep
  // the test independent of parallel workers and avoid timing-based sleeps.
  const preload = `
    import { Server } from 'node:http';
    Date.prototype.toISOString = () => '2026-01-01T00:00:00.000Z';
    const listen = Server.prototype.listen;
    Server.prototype.listen = function (...args) {
      this.once('listening', () => process.send(this.address().port));
      return listen.apply(this, args);
    };
    process.on('disconnect', () => process.exit());
  `;
  const child = fork(fileURLToPath(new URL('../../app/server.js', import.meta.url)), {
    execArgv: ['--import', `data:text/javascript,${encodeURIComponent(preload)}`],
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  let stderr = '';
  child.stderr!.on('data', (chunk) => { stderr += chunk; });

  try {
    const port = await new Promise<number>((resolve, reject) => {
      child.once('message', (message) => resolve(Number(message)));
      child.once('error', reject);
      child.once('exit', (code) => reject(new Error(`Server exited (${code}): ${stderr}`)));
    });
    const context = await playwright.request.newContext({ baseURL: `http://localhost:${port}` });
    try {
      const api = new ApiClient(context);
      await api.signUp(buildUser());
      const first = await api.task({ title: uniqueTitle('First') });
      const second = await api.task({ title: uniqueTitle('Second') });
      expect(second.createdAt).toBe(first.createdAt);

      const response = await api.listTasks();

      expect(response.status()).toBe(200);
      expect((await response.json()).tasks).toEqual([second, first]);
    } finally {
      await context.dispose();
    }
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  }
});
