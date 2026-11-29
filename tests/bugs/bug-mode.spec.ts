import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '../../playwright-utils/fixtures';
import { CATALOG, parseBugs } from '../../app/bugs.js';

// BUG-MODE requirements: how the planted-defect switch itself behaves.
const SERVER = fileURLToPath(new URL('../../app/server.js', import.meta.url));
const BUGS_DIR = fileURLToPath(new URL('.', import.meta.url));

test('[BUG-MODE-4] the server runs exactly the defects requested in BUGS', async ({ enabledBugs }) => {
  // Catches a hunt run against a reused secure server, or a server started with other BUGS.
  const requested = [...parseBugs(process.env.BUGS)].sort();

  expect([...enabledBugs].sort()).toEqual(requested);
});

test('[QA-10] every catalogued defect has exactly one detector, and every detector a defect', () => {
  const detectorFiles = readdirSync(BUGS_DIR).filter((f) => /^(SEC|FN)-.+\.spec\.ts$/.test(f));
  const ids = Object.keys(CATALOG);

  expect(detectorFiles.map((f) => f.replace('.spec.ts', '')).sort()).toEqual([...ids].sort());
  for (const id of ids) {
    const source = readFileSync(`${BUGS_DIR}/${id}.spec.ts`, 'utf8');
    expect(source, `${id}.spec.ts must call detects('${id}')`).toContain(`detects('${id}')`);
    expect(source, `${id}.spec.ts title must start with the ID`).toContain(`test('[${id} · `);
    expect(source.match(/\btest\(/g), `${id} must have exactly one test`).toHaveLength(1);
    expect(source.match(/\bdetects\(/g), `${id} must have exactly one detects call`).toHaveLength(1);
  }
});

for (const path of ['/', '/register.html', '/forgot.html', '/reset.html', '/tasks.html', '/task.html']) {
  test(`[BUG-MODE-3] ${path} shows the banner exactly when defects are on`, async ({
    page,
    enabledBugs,
    freshUser: { api },
    signIn,
  }) => {
    if (path.startsWith('/task')) await signIn(page, api.authToken!);

    await page.goto(path);
    // The page sets data-bug-mode once it has decided about the banner.
    await expect(page.locator('html')).toHaveAttribute('data-bug-mode', /.+/);

    const banner = page.getByTestId('bug-banner');
    if (enabledBugs.length === 0) {
      await expect(banner).toHaveCount(0);
    } else {
      await expect(banner).toBeVisible();
      for (const id of enabledBugs) await expect(banner).toContainText(id);
    }
  });
}

test('[BUG-MODE-3] with defects on the server binds to 127.0.0.1 and warns, even with HOST=0.0.0.0', async () => {
  const child = spawn(process.execPath, [SERVER], {
    env: { ...process.env, BUGS: 'SEC-01', HOST: '0.0.0.0', PORT: '0' },
  });
  let stdout = '';
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  try {
    await new Promise<void>((resolve, reject) => {
      child.stdout.on('data', (chunk) => {
        stdout += chunk;
        if (stdout.includes('running at')) resolve();
      });
      child.once('exit', (code) => reject(new Error(`server exited (${code}): ${stderr}`)));
    });
  } finally {
    child.kill();
  }

  expect(stdout).toContain('running at http://127.0.0.1:');
  expect(stderr).toContain('WARNING: TaskFlow is running with planted defects');
  expect(stderr).toContain('SEC-01');
});

for (const bugs of ['SEC-01,NOPE-99', 'all,NOPE-99']) {
  test(`[BUG-MODE-6] BUGS=${bugs} stops the server instead of starting`, () => {
    const result = spawnSync(process.execPath, [SERVER], {
      env: { ...process.env, BUGS: bugs, PORT: '0' },
      encoding: 'utf8',
      timeout: 10_000,
    });

    expect(result.error, 'the server must exit on its own').toBeUndefined();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Unknown bug ID in BUGS: NOPE-99');
  });
}
