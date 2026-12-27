import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../app/server.js', import.meta.url));

/**
 * Starts a private TaskFlow process on a free port, for tests that need a known
 * configuration (signing key, upload folder). Defects, the dev outbox and dev faults are off
 * unless `env` turns them on. errorLog() is what the server wrote to stderr so far.
 */
export async function startServer(
  env: Record<string, string> = {},
): Promise<{ url: string; stop: () => Promise<void>; errorLog: () => string }> {
  const child = spawn(process.execPath, [SERVER], {
    env: { ...process.env, BUGS: '', DEV_OUTBOX: '', DEV_FAULTS: '', JWT_SECRET: '', UPLOAD_DIR: '', ...env, PORT: '0' },
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  const port = await new Promise<string>((resolve, reject) => {
    let out = '';
    child.stdout.on('data', (chunk) => {
      out += chunk;
      const match = out.match(/running at http:\/\/[^:]+:(\d+)/);
      if (match) resolve(match[1]);
    });
    child.once('exit', (code) => reject(new Error(`server exited (${code}): ${stderr}`)));
  });
  return {
    url: `http://127.0.0.1:${port}`,
    errorLog: () => stderr,
    stop: async () => {
      if (child.exitCode !== null) return;
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    },
  };
}

/**
 * Like startServer, with a clock the test moves: Date.now() in the server returns the time given to
 * setTime() (it starts at 2033-05-18). No sleeps and no test-only API in the app.
 */
export async function startClockServer(
  env: Record<string, string> = {},
): Promise<{ url: string; stop: () => Promise<void>; setTime: (ms: number) => Promise<void>; now: number }> {
  const start = 2_000_000_000_000;
  const source = `
    let now = ${start};
    Date.now = () => now;
    process.on('message', (ms) => { now = ms; process.send(ms); });
    await import(${JSON.stringify(new URL('../app/server.js', import.meta.url).href)});
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', source], {
    env: { ...process.env, BUGS: '', DEV_OUTBOX: '', DEV_FAULTS: '', JWT_SECRET: '', UPLOAD_DIR: '', DB_PATH: ':memory:', HOST: '127.0.0.1', ...env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  let stderr = '';
  child.stderr!.on('data', (chunk) => (stderr += chunk));
  const port = await new Promise<string>((resolve, reject) => {
    let out = '';
    child.stdout!.on('data', (chunk) => {
      out += chunk;
      const match = out.match(/running at http:\/\/[^:]+:(\d+)/);
      if (match) resolve(match[1]);
    });
    child.once('exit', (code) => reject(new Error(`server exited (${code}): ${stderr}`)));
  });
  return {
    url: `http://127.0.0.1:${port}`,
    now: start,
    setTime: async (ms) => {
      const acknowledged = once(child, 'message');
      child.send(ms);
      if ((await acknowledged)[0] !== ms) throw new Error('The server clock did not move');
    },
    stop: async () => {
      if (child.exitCode !== null) return;
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    },
  };
}
