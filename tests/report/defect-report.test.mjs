import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDefectReport, renderDefectReport } from '../../scripts/defect-report.mjs';

const catalog = { 'SEC-04': 'Privilege escalation <script>"&', 'FN-01': 'Missing last page' };
const detector = (overrides = {}) => ({
  id: 'SEC-04', source: 'tests/bugs/SEC-04.spec.ts', title: '[SEC-04 · A01:2025 · CWE-915] refuses a role change',
  expectedStatus: 'failed', outcome: 'expected', annotations: [{ type: 'detects', description: 'SEC-04' }],
  results: [{ status: 'failed' }], ...overrides,
});
const report = (tests, overrides = {}) => buildDefectReport({ catalog, enabled: new Set(['SEC-04']), tests, status: 'passed', ...overrides });
const stateOf = (value) => value.rows.find((row) => row.id === 'SEC-04').state;

test('an expected annotated failure proves only the enabled defect was caught', () => {
  const value = report([detector()]);
  assert.equal(stateOf(value), 'caught');
  assert.equal(value.complete, true);
  assert.equal(value.summary.caught, 1);
  assert.equal(value.rows.find((row) => row.id === 'FN-01').state, 'not-tested');
  assert.equal(value.rows.find((row) => row.id === 'SEC-04').registry, 'A01:2025 · CWE-915');
});

for (const { name, input, state } of [
  { name: 'unexpected pass', input: detector({ outcome: 'unexpected', results: [{ status: 'passed' }] }), state: 'missed' },
  { name: 'timeout', input: detector({ outcome: 'unexpected', results: [{ status: 'timedOut' }] }), state: 'error' },
  { name: 'skipped test', input: detector({ outcome: 'skipped', results: [{ status: 'skipped' }] }), state: 'not-tested' },
  { name: 'failure before detects', input: detector({ annotations: [] }), state: 'error' },
  { name: 'a retry', input: detector({ results: [{ status: 'failed' }, { status: 'failed' }] }), state: 'error' },
]) {
  test(`${name} cannot prove a defect was caught`, () => {
    const value = report([input]);
    assert.equal(stateOf(value), state);
    assert.equal(value.complete, false);
  });
}

test('missing or duplicated detectors cannot complete a hunt', () => {
  assert.equal(report([]).complete, false);
  assert.equal(stateOf(report([detector(), detector()])), 'error');
  assert.equal(report([detector(), detector()]).complete, false);
});

test('a passing detector without the bug is secure evidence, not a caught defect', () => {
  const value = report([detector({ expectedStatus: 'passed', results: [{ status: 'passed' }] })], { enabled: new Set() });
  assert.equal(stateOf(value), 'secure-pass');
  assert.equal(value.summary.caught, 0);
  assert.equal(value.complete, false); // FN-01 was not selected.
});

test('an interrupted run remains incomplete even if a detector caught its defect', () => {
  assert.equal(report([detector()], { status: 'interrupted' }).complete, false);
});

test('HTML escapes catalogue and test text instead of interpreting markup', () => {
  const html = renderDefectReport(report([detector({ title: '[SEC-04 · CWE-915] <img src=x onerror=alert(1)>' })]));
  assert.ok(html.includes('&lt;script&gt;&quot;&amp;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('Caught / Пойман'));
});
