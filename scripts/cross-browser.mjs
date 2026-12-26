#!/usr/bin/env node
// Runs the UI suite in Firefox and WebKit (CROSS_BROWSER=1; projects in playwright.config.ts).
// Extra arguments go to Playwright: npm run test:cross-browser -- --project=webkit
// Needs the browsers once: npx playwright install firefox webkit

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (process.env.BUGS || process.env.COVERAGE) {
  console.error('The cross-browser run checks the secure app without coverage: unset BUGS and COVERAGE.');
  process.exit(2);
}
const run = spawnSync(process.execPath, [join(root, 'node_modules/@playwright/test/cli.js'), 'test', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, CROSS_BROWSER: '1' },
});
process.exit(run.status ?? 1);
