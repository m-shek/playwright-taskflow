#!/usr/bin/env node
// Runs the regular suite with code coverage (COVERAGE=1) and prints where the reports are.
// Extra arguments go to Playwright: npm run test:coverage -- --workers=2
// Reports: coverage/server/index.html and coverage/pages/index.html (see playwright-utils/coverage.ts).

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (process.env.BUGS) {
  console.error('Coverage measures the secure app: unset BUGS.');
  process.exit(2);
}
const run = spawnSync(process.execPath, [join(root, 'node_modules/@playwright/test/cli.js'), 'test', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, COVERAGE: '1' },
});
console.log('\nCoverage reports: coverage/server/index.html, coverage/pages/index.html');
process.exit(run.status ?? 1);
