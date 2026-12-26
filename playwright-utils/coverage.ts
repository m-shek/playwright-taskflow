import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import type { CoverageReportOptions } from 'monocart-coverage-reports';

/**
 * Code coverage of the app under test, collected while the regular suite runs (COVERAGE=1).
 *
 * - Server: the app runs with NODE_V8_COVERAGE and a loopback inspector; global teardown asks it
 *   through the inspector to write its counters (v8.takeCoverage), so no app code changes and no
 *   reliance on a graceful exit, which Windows does not give a killed process.
 * - Pages: the `page` fixture records JavaScript coverage in Chromium (script files and inline
 *   scripts of the HTML pages), across the navigations the test makes (recordPageCoverage), and
 *   adds it to a shared cache that teardown turns into a report.
 *
 * Not measured, so the numbers are a lower bound: tests that start their own server process or open
 * pages through `browser.newContext()`, and code a page runs just before it leaves on its own
 * (a link, a redirect, logout), because Chromium drops a document's counters when it navigates.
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
  pages: { lines: 84, branches: 73 },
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

type ScriptCoverage = Awaited<ReturnType<Page['coverage']['stopJSCoverage']>>[number];

/**
 * Records the JavaScript a page runs, across the navigations a test makes.
 *
 * Chromium drops a document's counters as soon as a navigation away from it starts, so
 * `page.coverage` alone keeps only the page the test ends on. Here the recording is also stopped
 * and restarted just before each navigation the test itself starts (goto, reload, back, forward),
 * while the current page is still alive, and the report adds the parts up. Navigations the page
 * starts on its own (a link, a redirect, logout) cannot be caught in time: the code that runs on
 * a page just before it leaves is under-counted, so the numbers stay a lower bound.
 */
export async function recordPageCoverage(page: Page) {
  const parts: ScriptCoverage[] = [];
  const start = () => page.coverage.startJSCoverage({ resetOnNavigation: false });
  const take = async () => {
    parts.push(...(await page.coverage.stopJSCoverage()));
    await start();
  };
  for (const method of ['goto', 'reload', 'goBack', 'goForward'] as const) {
    const original = page[method].bind(page) as (...args: unknown[]) => Promise<unknown>;
    // Typed loosely on purpose: the wrapper only runs code before the original call.
    (page as unknown as Record<string, unknown>)[method] = async (...args: unknown[]) => {
      await take().catch(() => {});
      return original(...args);
    };
  }
  await start();
  return {
    /** Ends the recording and returns every part of it; a closed page keeps the parts taken before. */
    async stop(): Promise<ScriptCoverage[]> {
      parts.push(...(await page.coverage.stopJSCoverage().catch(() => [])));
      return parts;
    },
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
