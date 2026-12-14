// Unit tests of the MCP server through a real MCP client.
// The hunt and the app are replaced by fakes, so these run in about a second.
//   npm run test:mcp
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { createServer, DEFECT_IDS, ROOT, summariseHunt } from './server.mjs';

const report = (rows, extra = {}) => ({
  exitCode: 0,
  timedOut: false,
  outputTail: '',
  report: { mode: 'hunt', complete: true, generatedAt: new Date().toISOString(), rows, ...extra },
});
const row = (id, state, enabled = true) => ({ id, state, enabled, source: `tests/bugs/${id}.spec.ts`, description: id });

async function connect(options) {
  const server = createServer(options);
  const client = new Client({ name: 'test', version: '1.0.0' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  await client.connect(clientSide);
  return client;
}

const fakeApps = () => {
  let running;
  return {
    calls: [],
    get running() { return running; },
    async start(selection) {
      this.calls.push(selection);
      running = { url: 'http://127.0.0.1:3400', bugs: selection === 'all' ? 'all' : selection.join(',') || 'none', pid: 1 };
      return running;
    },
    async stop() { const was = !!running; running = undefined; return was; },
  };
};

describe('discovery', () => {
  let client;
  before(async () => { client = await connect({ hunt: async () => report([]), apps: fakeApps() }); });
  after(() => client.close());

  test('lists the three tools with descriptions', async () => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), ['run_detectors', 'start_app', 'stop_app']);
    for (const tool of tools) assert.ok(tool.description.length > 40, `${tool.name} needs a description the model can route on`);
  });

  test('lists the two prompts', async () => {
    const { prompts } = await client.listPrompts();
    assert.deepEqual(prompts.map((prompt) => prompt.name).sort(), ['hunt_defect', 'triage_hunt']);
  });

  test('the catalogue resource lists every defect with its detector and report', async () => {
    const { contents } = await client.readResource({ uri: 'taskflow://defects' });
    const catalogue = JSON.parse(contents[0].text);
    assert.equal(catalogue.length, DEFECT_IDS.length);
    assert.deepEqual(catalogue.find((entry) => entry.id === 'SEC-04'), {
      id: 'SEC-04',
      kind: 'security',
      description: 'PATCH /api/me accepts the role field (A01:2025, API3:2023, CWE-915)',
      detector: 'tests/bugs/SEC-04.spec.ts',
      report: 'taskflow://defects/SEC-04',
    });
    assert.equal(catalogue.find((entry) => entry.id === 'FN-02').kind, 'functional');
  });

  test('the report template is listed for every defect', async () => {
    const { resources } = await client.listResources();
    for (const id of DEFECT_IDS) assert.ok(resources.some((resource) => resource.uri === `taskflow://defects/${id}`), id);
  });

  test('a defect report is read from docs/bugs', async () => {
    const { contents } = await client.readResource({ uri: 'taskflow://defects/FN-02' });
    assert.equal(contents[0].text, await readFile(join(ROOT, 'docs', 'bugs', 'FN-02.md'), 'utf8'));
  });

  for (const uri of ['taskflow://defects/NOPE', 'taskflow://defects/..%2F..%2Fpackage.json', 'taskflow://defects/sec-04']) {
    test(`an ID outside the catalogue is refused: ${uri}`, async () => {
      await assert.rejects(client.readResource({ uri }));
    });
  }
});

describe('run_detectors', () => {
  test('passes the selection through and returns a lean summary', async () => {
    const seen = [];
    const client = await connect({
      hunt: async (selection) => { seen.push(selection); return report([row('SEC-04', 'caught'), row('FN-02', 'not-tested', false)]); },
      apps: fakeApps(),
    });
    const result = await client.callTool({ name: 'run_detectors', arguments: { defects: ['SEC-04'] } });
    assert.deepEqual(seen, [['SEC-04']]);
    assert.equal(result.isError, false);
    assert.equal(result.structuredContent.complete, true);
    assert.deepEqual(result.structuredContent.caught, ['SEC-04']);
    assert.deepEqual(result.structuredContent.problems, []);
    assert.equal(result.structuredContent.outputTail, undefined, 'no log on success');
    await client.close();
  });

  for (const defects of [['SEC-99'], ['sec-04'], [], 'everything', ['SEC-04; rm -rf /']]) {
    test(`rejects ${JSON.stringify(defects)} before the hunt runs`, async () => {
      let ran = false;
      const client = await connect({ hunt: async () => { ran = true; return report([]); }, apps: fakeApps() });
      const result = await client.callTool({ name: 'run_detectors', arguments: { defects } });
      assert.equal(result.isError, true);
      assert.equal(ran, false);
      await client.close();
    });
  }

  test('refuses a second hunt while one is running', async () => {
    let release;
    const client = await connect({
      hunt: () => new Promise((done) => { release = () => done(report([row('SEC-04', 'caught')])); }),
      apps: fakeApps(),
    });
    const first = client.callTool({ name: 'run_detectors', arguments: { defects: ['SEC-04'] } });
    await new Promise((wait) => setTimeout(wait, 50));
    const second = await client.callTool({ name: 'run_detectors', arguments: { defects: ['SEC-04'] } });
    assert.equal(second.isError, true);
    assert.match(second.content[0].text, /already running/);
    release();
    assert.equal((await first).structuredContent.complete, true);
    await client.close();
  });

  test('refuses to hunt while start_app is running', async () => {
    const client = await connect({ hunt: async () => report([]), apps: fakeApps() });
    await client.callTool({ name: 'start_app', arguments: { defects: ['SEC-04'] } });
    const result = await client.callTool({ name: 'run_detectors', arguments: { defects: ['SEC-04'] } });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /stop_app/);
    await client.close();
  });

  test('a hunt that throws becomes a tool error, not a crash', async () => {
    const client = await connect({ hunt: async () => { throw new Error('spawn ENOENT'); }, apps: fakeApps() });
    const result = await client.callTool({ name: 'run_detectors', arguments: { defects: 'all' } });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /spawn ENOENT/);
    await client.close();
  });
});

describe('summariseHunt', () => {
  test('a missed defect makes the run incomplete and keeps the log tail', () => {
    const summary = summariseHunt(
      { ...report([row('SEC-04', 'caught'), row('FN-02', 'missed')]), exitCode: 1, outputTail: 'FN-02 passed' },
      'all',
    );
    assert.equal(summary.complete, false);
    assert.equal(summary.verdict, '1 of 2 enabled defects caught');
    assert.deepEqual(summary.problems.map((problem) => [problem.id, problem.state]), [['FN-02', 'missed']]);
    assert.equal(summary.outputTail, 'FN-02 passed');
  });

  test('a run that left no fresh report is not complete', () => {
    const summary = summariseHunt({ exitCode: 1, timedOut: false, outputTail: 'boom', report: undefined }, ['SEC-04']);
    assert.equal(summary.complete, false);
    assert.equal(summary.verdict, 'no defect report from this run');
  });

  test('a timeout is not complete', () => {
    assert.equal(summariseHunt({ ...report([row('SEC-04', 'caught')]), timedOut: true }, ['SEC-04']).verdict, 'timed out');
  });

  test('a zero exit code is required even if every row is caught', () => {
    assert.equal(summariseHunt({ ...report([row('SEC-04', 'caught')]), exitCode: 1 }, ['SEC-04']).complete, false);
  });
});

describe('start_app and stop_app', () => {
  test('start, refuse a hunt meanwhile, stop', async () => {
    const apps = fakeApps();
    const client = await connect({ hunt: async () => report([]), apps });
    const started = await client.callTool({ name: 'start_app', arguments: { defects: [] } });
    assert.equal(started.structuredContent.url, 'http://127.0.0.1:3400');
    assert.equal(started.structuredContent.bugs, 'none');
    assert.deepEqual(apps.calls, [[]]);
    assert.equal((await client.callTool({ name: 'stop_app', arguments: {} })).content[0].text, 'TaskFlow stopped.');
    assert.equal((await client.callTool({ name: 'stop_app', arguments: {} })).content[0].text, 'TaskFlow was not running.');
    await client.close();
  });
});

describe('prompts', () => {
  test('hunt_defect walks through reproduce, stop, detect', async () => {
    const client = await connect({ hunt: async () => report([]), apps: fakeApps() });
    const { messages } = await client.getPrompt({ name: 'hunt_defect', arguments: { id: 'SEC-04' } });
    const steps = messages[0].content.text;
    for (const part of ['taskflow://defects/SEC-04', 'start_app', 'stop_app', 'run_detectors', 'Do not edit files']) assert.ok(steps.includes(part), part);
    assert.ok(steps.indexOf('stop_app') < steps.indexOf('run_detectors'), 'the manual app must stop before the hunt');
    await client.close();
  });
});

describe('stdio entry point', () => {
  test('node mcp/server.mjs answers over stdio', async () => {
    const client = new Client({ name: 'stdio-test', version: '1.0.0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(ROOT, 'mcp', 'server.mjs')], cwd: ROOT }));
    const { tools } = await client.listTools();
    assert.equal(tools.length, 3);
    await client.close();
  });
});
