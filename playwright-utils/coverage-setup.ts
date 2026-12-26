import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { CDPClient, CoverageReport } from 'monocart-coverage-reports';
import { INSPECT_PORT, SERVER_RAW_DIR, checkThresholds, coverageOptions } from './coverage';

/**
 * Global setup of a coverage run (COVERAGE=1). Starts clean and returns the teardown, which
 * writes the server and page reports to coverage/ and fails the run below the thresholds.
 * The web server starts before global setup and stops after teardown.
 */
export default async function coverageSetup() {
  new CoverageReport(coverageOptions('pages')).cleanCache();
  // Leftovers of an interrupted run. Only the files: the running server owns the folder.
  for (const name of existsSync(SERVER_RAW_DIR) ? readdirSync(SERVER_RAW_DIR) : []) {
    rmSync(join(SERVER_RAW_DIR, name), { force: true });
  }

  return async function coverageTeardown() {
    const client = await CDPClient({ port: INSPECT_PORT });
    if (!client) throw new Error(`Coverage: no inspector on port ${INSPECT_PORT}. Is another server reused?`);
    const rawDir = await client.writeCoverage();
    await client.close();

    const failures: string[] = [];
    for (const area of ['server', 'pages'] as const) {
      const report = new CoverageReport(coverageOptions(area));
      if (area === 'server') {
        report.cleanCache();
        await report.addFromDir(rawDir);
      }
      const results = await report.generate();
      if (!results) failures.push(`${area}: no coverage data was collected`);
      else failures.push(...checkThresholds(area, results.summary));
    }
    if (failures.length) throw new Error(`Coverage below the minimum:\n${failures.join('\n')}`);
  };
}
