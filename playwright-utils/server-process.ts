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
