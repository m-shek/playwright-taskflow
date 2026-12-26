import { fileURLToPath } from 'node:url';
import type { CoverageReportOptions } from 'monocart-coverage-reports';

/**
 * Code coverage of the app under test, collected while the regular suite runs (COVERAGE=1).
 *
 * - Server: the app runs with NODE_V8_COVERAGE and a loopback inspector; global teardown asks it
 *   through the inspector to write its counters (v8.takeCoverage), so no app code changes and no
 *   reliance on a graceful exit, which Windows does not give a killed process.
 * - Pages: the `page` fixture records JavaScript coverage in Chromium (scripts files and inline
 *   scripts of the HTML pages) and adds it to a shared cache that teardown turns into a report.
 *
 * Tests that start their own server process or open pages through `browser.newContext()` are not
 * measured: the numbers are a lower bound.
 */
export const COVERAGE = process.env.COVERAGE === '1';

/** Inspector port of the server under test; loopback only, coverage runs only. */
export const INSPECT_PORT = Number(process.env.COVERAGE_INSPECT_PORT ?? 9339);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const SERVER_RAW_DIR = `${ROOT}coverage/.v8-server`;

/**
 * Minimum line and branch percentages, as the V8 report and the console summary show them
 * (V8 counts every line of a file; the Istanbul-style coverage-summary.json counts only
 * executable lines and reads a few points higher). Set a little below the measured values, so
 * that removing tests fails the run while ordinary changes do not. Raise them as coverage grows.
 * Most uncovered server lines are planted-defect branches, which run only in hunt mode.
 */
export const THRESHOLDS = {
  server: { lines: 88, branches: 83 },
  pages: { lines: 81, branches: 66 },
} as const;

type Area = keyof typeof THRESHOLDS;

export function coverageOptions(area: Area): CoverageReportOptions {
  return {
    name: area === 'server' ? 'TaskFlow server coverage' : 'TaskFlow pages coverage',
    outputDir: `${ROOT}coverage/${area}`,
    baseDir: ROOT,
    reports: [['v8'], ['console-summary'], ['markdown-summary'], ['json-summary'], ['lcovonly']],
    logging: 'error',
    ...(area === 'server'
      ? {
          // The app's own modules and the rules it shares with the browser; not node_modules or built-ins.
          entryFilter: (entry) => entry.url.startsWith('file:') && /\/app\/(?:[^/]+|public\/(?:text|dates)\.js)$/.test(entry.url),
          sourcePath: (filePath) => filePath.replace(/^.*?\/?app\//, 'app/'),
        }
      : {
          // Scripts and HTML pages served by the app; inline scripts are measured inside the HTML entry.
          // "/" is the login page, index.html.
          entryFilter: (entry) => /^https?:\/\/(127\.0\.0\.1|localhost):\d+\/(?:[^?#]*\.(js|html))?([?#]|$)/.test(entry.url),
          // task.html?id=… is one page: without this every task id becomes a file of its own.
          onEntry: (entry) => {
            entry.url = entry.url.replace(/[?#].*$/, '').replace(/\/$/, '/index.html');
          },
          sourcePath: (filePath) => filePath.replace(/^(?:app\/public\/)?.*?[:-]\d+\//, 'app/public/'),
        }),
  };
}

export function checkThresholds(area: Area, summary: { lines: { pct: number | string }; branches: { pct: number | string } }) {
  const failures: string[] = [];
  for (const metric of ['lines', 'branches'] as const) {
    const actual = Number(summary[metric].pct);
    const minimum = THRESHOLDS[area][metric];
    if (!(actual >= minimum)) failures.push(`${area} ${metric} ${actual}% is below ${minimum}%`);
  }
  return failures;
}
