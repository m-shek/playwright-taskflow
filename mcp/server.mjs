// TaskFlow MCP server: lets an AI agent hunt the planted defects.
//
//   Tools      run_detectors, start_app, stop_app
//   Resources  taskflow://defects, taskflow://defects/{id}, taskflow://hunt/latest
//   Prompts    hunt_defect, triage_hunt
//
// stdout is the MCP channel: log with console.error only.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { CATALOG } from '../app/bugs.js';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFECT_IDS = Object.keys(CATALOG);
/** Port of the app started by start_app: apart from the tests (3000) and the hunt (3100). */
export const APP_PORT = 3400;

const HUNT_TIMEOUT_MS = 10 * 60_000;
const OUTPUT_TAIL = 2_000;

const kindOf = (id) => (id.startsWith('SEC-') ? 'security' : 'functional');
const text = (value) => ({ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) });
const toolError = (message) => ({ content: [text(message)], isError: true });

// One shared schema: either "all" or a list of catalogue IDs. Anything else is
// rejected by the SDK before a handler runs, so no free text reaches a process.
const defectSelection = z
  .union([z.literal('all'), z.array(z.enum(DEFECT_IDS)).min(1).max(DEFECT_IDS.length)])
  .describe('"all", or defect IDs from taskflow://defects, e.g. ["SEC-04", "FN-02"]');

const IS_WINDOWS = process.platform === 'win32';
/** After a forced stop, how long to wait for the output pipes to close before giving up on them. */
const PIPE_GRACE_MS = 5_000;
/** How long each stop step may take before the next, harder one (or giving up). */
const KILL_WAIT_MS = 5_000;

const hasExited = (child) => child.exitCode !== null || child.signalCode !== null;

/** Resolves true when the child exits within `ms`, false otherwise. Never waits longer. */
function waitForExit(child, ms) {
  return new Promise((done) => {
    if (hasExited(child)) return done(true);
    const onExit = () => {
      clearTimeout(timer);
      done(true);
    };
    const timer = setTimeout(() => {
      child.off('exit', onExit);
      done(false);
    }, ms);
    child.once('exit', onExit);
  });
}

/** Signals the child's process group (POSIX, spawned detached), or the child alone if that fails. */
function signalGroup(child, signal) {
  try {
    process.kill(-child.pid, signal);
  } catch {
    try {
      child.kill(signal);
    } catch {
      // already gone
    }
  }
}

/**
 * Stops a child process together with what it started, and resolves true once it has exited
 * (false if it would not, after at most two waits of `waitMs`). child.kill() alone ends only the
 * parent. Windows: `taskkill /T` ends the whole tree, with child.kill() if taskkill fails.
 * POSIX: the child must be spawned with `detached: true` to lead its own process group; the group
 * gets SIGTERM, then SIGKILL. Processes that Playwright started in groups of their own are stopped
 * by Playwright's own SIGTERM handling, not by the group signal.
 */
export async function killTree(child, { waitMs = KILL_WAIT_MS } = {}) {
  if (hasExited(child)) return true;
  if (IS_WINDOWS) {
    await new Promise((done) => {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      killer.on('error', () => { child.kill(); done(); });
      killer.on('exit', (code) => { if (code !== 0) child.kill(); done(); });
    });
    return waitForExit(child, waitMs);
  }
  signalGroup(child, 'SIGTERM');
  if (await waitForExit(child, waitMs)) return true;
  signalGroup(child, 'SIGKILL');
  return waitForExit(child, waitMs);
}

/** Hunts in progress, so a shutdown can stop them too. A hunt stays here until its pipes close. */
const activeHunts = new Set();
export const stopHunts = () => Promise.all([...activeHunts].map((child) => killTree(child)));

/** Runs the bug detectors with the selected defects switched on and returns the defect report. */
export async function runHunt(selection, { root = ROOT, timeoutMs = HUNT_TIMEOUT_MS } = {}) {
  const ids = selection === 'all' ? [] : [...new Set(selection)];
  // A subset runs only its own detectors: isolation against other defects is checked by the full hunt.
  const files = ids.map((id) => `tests/bugs/${id}.spec.ts`);
  const cli = join(root, 'node_modules', '@playwright', 'test', 'cli.js');
  // --reporter replaces the configured reporters, so the defect reporter (it writes
  // bug-report/results.json) is named again; the HTML reporter is left out because
  // locally it opens a browser on failure and waits.
  const args = [cli, 'test', '--project=bugs', '--retries=0', '--reporter=line,./playwright-utils/defect-reporter.ts', ...files];
  const env = { ...process.env, BUGS: selection === 'all' ? 'all' : ids.join(',') };
  delete env.BASE_URL; // the hunt must start its own server with the defects on
  const startedAt = Date.now();

  const { code, output, timedOut } = await new Promise((done, fail) => {
    const child = spawn(process.execPath, args, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], detached: !IS_WINDOWS });
    activeHunts.add(child);
    let output = '';
    const keep = (chunk) => { output = (output + chunk).slice(-OUTPUT_TAIL * 4); };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    let timedOut = false;
    const timer = setTimeout(async () => {
      timedOut = true;
      await killTree(child); // bounded: resolves even if the process would not stop
      // A grandchild that survived may still hold the output pipes, and 'close' waits for them.
      setTimeout(() => done({ code: child.exitCode, output, timedOut }), PIPE_GRACE_MS).unref();
    }, timeoutMs);
    child.on('error', (error) => { clearTimeout(timer); activeHunts.delete(child); fail(error); });
    child.on('close', (code) => { clearTimeout(timer); activeHunts.delete(child); done({ code, output, timedOut }); });
  });

  let report;
  try {
    report = JSON.parse(await readFile(join(root, 'bug-report', 'results.json'), 'utf8'));
  } catch {
    report = undefined;
  }
  // A report left by an earlier run must not pass for this one.
  if (report && !(Date.parse(report.generatedAt) >= startedAt)) report = undefined;
  return { exitCode: code, timedOut, outputTail: output.slice(-OUTPUT_TAIL), report };
}

/** A lean summary for the model: verdict, counts, and only the rows that need attention. */
export function summariseHunt({ exitCode, timedOut, outputTail, report }, selection) {
  const wanted = selection === 'all' ? null : new Set(selection);
  if (timedOut || !report) {
    return {
      complete: false,
      verdict: timedOut ? 'timed out' : 'no defect report from this run',
      exitCode,
      outputTail,
    };
  }
  const rows = report.rows.filter((row) => row.enabled && (!wanted || wanted.has(row.id)));
  const caught = rows.filter((row) => row.state === 'caught').map((row) => row.id);
  const problems = rows
    .filter((row) => row.state !== 'caught')
    .map(({ id, state, source, description }) => ({ id, state, detector: source, description }));
  const complete = report.complete && exitCode === 0 && problems.length === 0;
  return {
    complete,
    verdict: complete ? `all ${rows.length} enabled defects caught` : `${caught.length} of ${rows.length} enabled defects caught`,
    exitCode,
    caught,
    problems,
    ...(complete ? {} : { outputTail }),
    fullReport: 'taskflow://hunt/latest',
  };
}

/** Starts and stops one TaskFlow instance on loopback for manual exploration. */
export function createAppManager({ root = ROOT, port = APP_PORT } = {}) {
  let app;
  return {
    get running() {
      return app && { url: app.url, bugs: app.bugs, pid: app.child.pid };
    },
    async start(selection) {
      if (app) throw new Error(`TaskFlow is already running at ${app.url}; call stop_app first`);
      const bugs = selection === 'all' ? 'all' : selection.join(',');
      const url = `http://127.0.0.1:${port}`;
      const child = spawn(process.execPath, [join(root, 'app', 'server.js')], {
        cwd: root,
        // HOST pins secure mode to loopback too; with BUGS the server picks loopback itself.
        env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', BUGS: bugs, DEV_OUTBOX: '1', APP_URL: `http://127.0.0.1:${port}` },
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: !IS_WINDOWS,
      });
      let log = '';
      child.stdout.on('data', (chunk) => { log += chunk; });
      child.stderr.on('data', (chunk) => { log += chunk; });
      app = { child, url, bugs: bugs || 'none' };
      child.on('exit', () => { if (app?.child === child) app = undefined; });

      const deadline = Date.now() + 15_000;
      while (Date.now() < deadline) {
        if (!app || app.child !== child) throw new Error(`TaskFlow exited during start:\n${log.slice(-OUTPUT_TAIL)}`);
        try {
          if ((await fetch(`${url}/api/health`)).ok) return this.running;
        } catch {
          // not listening yet
        }
        await new Promise((wait) => setTimeout(wait, 200));
      }
      await this.stop();
      throw new Error(`TaskFlow did not answer at ${url}/api/health within 15 s:\n${log.slice(-OUTPUT_TAIL)}`);
    },
    async stop() {
      if (!app) return false;
      const { child } = app;
      app = undefined;
      await killTree(child);
      return true;
    },
  };
}

/**
 * Builds the MCP server. `hunt` and `apps` are injectable so tests can run without Playwright.
 */
export function createServer({ root = ROOT, hunt = runHunt, apps = createAppManager({ root }) } = {}) {
  const server = new McpServer({ name: 'taskflow', version: '1.0.0' });
  let huntRunning = false;

  // ---------- Resources: what the model reads ----------

  server.registerResource(
    'defect-catalogue',
    'taskflow://defects',
    {
      title: 'Planted defect catalogue',
      description:
        'All planted defects in TaskFlow: ID, kind (security or functional), one-line description, detector test and the URI of the manual reproduction report. Read this before choosing IDs for run_detectors or start_app.',
      mimeType: 'application/json',
    },
    async (uri) => ({
      contents: [{
        uri: uri.href,
        mimeType: 'application/json',
        text: JSON.stringify(
          DEFECT_IDS.map((id) => ({
            id,
            kind: kindOf(id),
            description: CATALOG[id],
            detector: `tests/bugs/${id}.spec.ts`,
            report: `taskflow://defects/${id}`,
          })),
          null,
          2,
        ),
      }],
    }),
  );

  server.registerResource(
    'defect-report',
    new ResourceTemplate('taskflow://defects/{id}', {
      list: async () => ({
        resources: DEFECT_IDS.map((id) => ({ uri: `taskflow://defects/${id}`, name: `${id}: ${CATALOG[id]}` })),
      }),
    }),
    {
      title: 'Manual reproduction report for one defect',
      description:
        'Bug-bounty style report for one planted defect: steps to reproduce, expected and actual result, impact. Use it to reproduce the defect by hand after start_app.',
      mimeType: 'text/markdown',
    },
    async (uri, { id }) => {
      // Only catalogue IDs map to files, so the URI can never name another path.
      if (!DEFECT_IDS.includes(id)) throw new Error(`Unknown defect ID "${id}". See taskflow://defects.`);
      return {
        contents: [{ uri: uri.href, mimeType: 'text/markdown', text: await readFile(join(root, 'docs', 'bugs', `${id}.md`), 'utf8') }],
      };
    },
  );

  server.registerResource(
    'latest-hunt',
    'taskflow://hunt/latest',
    {
      title: 'Latest defect report',
      description:
        'Full JSON result of the most recent hunt: every catalogued defect with its state (caught, missed, error, not-tested, secure-pass). Larger than the run_detectors summary; read it only when the summary is not enough.',
      mimeType: 'application/json',
    },
    async (uri) => {
      let body;
      try {
        body = await readFile(join(root, 'bug-report', 'results.json'), 'utf8');
      } catch {
        body = JSON.stringify({ error: 'No hunt has been run yet. Call run_detectors first.' });
      }
      return { contents: [{ uri: uri.href, mimeType: 'application/json', text: body }] };
    },
  );

  // ---------- Tools: what the model does ----------

  server.registerTool(
    'run_detectors',
    {
      title: 'Run defect detectors',
      description:
        'Switches the selected planted defects on, runs their Playwright detector tests without retries, and returns a short verdict: which defects were caught and which were missed or errored. Takes a few seconds for one ID and about half a minute for "all". Use it to prove a detector catches its defect. Do not use it to explore the app by hand: use start_app for that.',
      inputSchema: z.object({ defects: defectSelection }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ defects }) => {
      if (huntRunning) return toolError('A hunt is already running. Wait for it to finish, then call run_detectors again.');
      if (apps.running) return toolError(`Stop the app started by start_app first (${apps.running.url}): call stop_app.`);
      huntRunning = true;
      try {
        const summary = summariseHunt(await hunt(defects, { root }), defects);
        return { content: [text(summary)], structuredContent: summary, isError: false };
      } catch (error) {
        return toolError(`The hunt could not run: ${error.message}`);
      } finally {
        huntRunning = false;
      }
    },
  );

  server.registerTool(
    'start_app',
    {
      title: 'Start TaskFlow with defects',
      description: `Starts TaskFlow on http://127.0.0.1:${APP_PORT} with the selected planted defects on (an empty list starts the secure app), so the defect can be reproduced by hand through the browser or the REST API. Loopback only; in-memory data. One instance at a time: call stop_app when done.`,
      inputSchema: z.object({
        defects: z
          .union([z.literal('all'), z.array(z.enum(DEFECT_IDS)).max(DEFECT_IDS.length)])
          .describe('"all", defect IDs from taskflow://defects, or [] for the secure app'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ defects }) => {
      if (huntRunning) return toolError('A hunt is running. Wait for run_detectors to finish.');
      try {
        const running = await apps.start(defects);
        const result = { ...running, passwordResetOutbox: `${running.url}/api/dev/outbox`, next: 'Reproduce, then call stop_app.' };
        return { content: [text(result)], structuredContent: result };
      } catch (error) {
        return toolError(error.message);
      }
    },
  );

  server.registerTool(
    'stop_app',
    {
      title: 'Stop TaskFlow',
      description: 'Stops the TaskFlow instance started by start_app. Its in-memory data is lost.',
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async () => ({ content: [text((await apps.stop()) ? 'TaskFlow stopped.' : 'TaskFlow was not running.')] }),
  );

  // ---------- Prompts: ready-made workflows ----------

  server.registerPrompt(
    'hunt_defect',
    {
      title: 'Hunt one defect',
      description: 'Reproduce one planted defect by hand, then prove its detector catches it.',
      argsSchema: z.object({ id: z.string().describe('Defect ID from taskflow://defects, e.g. SEC-04') }),
    },
    ({ id }) => ({
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Hunt the planted TaskFlow defect "${id}". Follow these steps in order:

1. Check that "${id}" is an ID in the resource taskflow://defects. If it is not, show the closest IDs and ask me which one I meant; wait for my answer.
2. Read taskflow://defects/${id} for the reproduction steps.
3. Call start_app with defects ["${id}"].
4. Reproduce the defect by hand against the URL start_app returns, through the REST API or a browser tool if one is connected. Note the request and the observed result.
5. Call stop_app.
6. Call run_detectors with defects ["${id}"].
7. Report: what you did, what you observed, and the detector verdict (caught or not).

Use only these MCP tools and resources and a browser or HTTP tool for step 4. Do not edit files and do not run shell commands.`,
        },
      }],
    }),
  );

  server.registerPrompt(
    'triage_hunt',
    {
      title: 'Run and triage the full hunt',
      description: 'Run every detector with all defects on and explain anything that was not caught.',
    },
    () => ({
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Run the full TaskFlow defect hunt and triage the result:

1. Call run_detectors with defects "all".
2. If the verdict is complete, report the number of caught defects and stop.
3. Otherwise, for each problem: read taskflow://defects/<id>, then the detector file it names, and explain the most likely reason it was missed or errored.
4. If the summary is not enough, read taskflow://hunt/latest.
5. Report a table: ID, state, likely cause, suggested fix. Do not change any files.`,
        },
      }],
    }),
  );

  return server;
}

// Started directly (node mcp/server.mjs): serve over stdio.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { serveStdio } = await import('@modelcontextprotocol/server/stdio');
  const apps = createAppManager();
  const handle = serveStdio(() => createServer({ apps }));
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    await Promise.all([apps.stop(), stopHunts()]);
    await handle.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  // A client usually ends the session by closing stdin, without a signal. The app and a running
  // hunt must not outlive it. (A forced kill of this process cannot be caught: on Windows its
  // children then stay, which is why stop_app exists.)
  process.stdin.on('end', shutdown);
  process.stdin.on('close', shutdown);
  console.error('TaskFlow MCP server ready on stdio');
}
