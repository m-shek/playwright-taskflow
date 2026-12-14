import { relative, basename } from 'node:path';
import type { FullResult, Reporter, Suite } from '@playwright/test/reporter';
import { CATALOG, enabledBugs } from '../app/bugs.js';
import { buildDefectReport, writeDefectReport } from '../scripts/defect-report.mjs';

export default class DefectReporter implements Reporter {
  private suite?: Suite;

  onBegin(_config: unknown, suite: Suite) {
    this.suite = suite;
  }

  async onEnd(result: FullResult) {
    const tests = (this.suite?.allTests() ?? []).map((test) => ({
      id: basename(test.location.file, '.spec.ts'),
      source: relative(process.cwd(), test.location.file).replaceAll('\\', '/'),
      title: test.title,
      expectedStatus: test.expectedStatus,
      annotations: test.annotations,
      outcome: test.outcome(),
      results: test.results.map(({ status }) => ({ status })),
    }));
    const report = buildDefectReport({ catalog: CATALOG, enabled: enabledBugs, tests, status: result.status });
    await writeDefectReport({ ...report, playwrightReportUrl: process.env.CI ? 'index.html' : '../playwright-report/index.html' }, 'bug-report');
    // A filtered, skipped or duplicated detector must not make an incomplete hunt green.
    if (enabledBugs.size && !report.complete) return { status: 'failed' as const };
  }

  printsToStdio() {
    return false;
  }
}
