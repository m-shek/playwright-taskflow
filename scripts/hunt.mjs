// Runs the bug detectors against a server with planted defects switched on.
//   npm run test:hunt              -> BUGS=all
//   npm run test:hunt -- SEC-04    -> only SEC-04
// Every detector for an enabled defect is marked test.fail(), so a green run
// means each planted defect was caught.
import { spawnSync } from 'node:child_process';

const bugs = process.argv[2] ?? 'all';
const extra = process.argv.slice(3);
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

// No retries: a detector that misses its defect on the first attempt must fail
// the run, not turn "flaky" when a retry happens to fail.
const result = spawnSync(npx, ['playwright', 'test', '--project=bugs', '--retries=0', ...extra], {
  stdio: 'inherit',
  env: { ...process.env, BUGS: bugs },
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
