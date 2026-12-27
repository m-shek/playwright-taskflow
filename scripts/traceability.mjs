#!/usr/bin/env node
// Requirement coverage: which automated tests check each requirement of both specifications.
//
//   node scripts/traceability.mjs           writes docs/traceability.md
//   node scripts/traceability.mjs --check   fails if a requirement has no test and no reason,
//                                           or if docs/traceability.md is out of date (CI)
//
// A test checks a requirement when
//   1. it carries the tag (`{ tag: '@FR-11.2' }`; run them with `npx playwright test --grep @FR-11.2`),
//   2. its title names the requirement ("Password change (FR-13.2)"), or
//   3. it is the detector of a planted defect whose catalog row names the requirement
//      (docs/bug-catalog.md, "Feature" column): in secure mode a detector asserts the correct behaviour.
// A bare section ID such as "FR-19" counts for none of its sub-requirements: tag the tests instead.
//
// A requirement that names several cases (roles, for example) can be split into parts in PARTS.
// A test then names its part in the tag: `{ tag: '@FR-17.5:editor' }`. `--grep @FR-17.5` still
// selects every test of the requirement, and --check fails while a part has no test.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'docs/traceability.md');
const ID = String.raw`(?:FR-\d+\.\d+|UI-\d+|NFR-\d+)`;

/** Requirements checked without a Playwright test, and how. Keep this list short and honest. */
const NOT_AUTOMATED = {
  'FR-10.1': ['code review + CI', 'package.json has no database dependency; CI runs on a clean install', 'ревью кода и CI', 'в package.json нет зависимости от СУБД; CI ставит всё с нуля'],
  'NFR-1': ['code review', 'scrypt with a per-user salt and timingSafeEqual in app/server.js; timing is not measurable in a test', 'ревью кода', 'scrypt с солью на пользователя и timingSafeEqual в app/server.js; время в тесте не измерить'],
  'NFR-5': ['CI', 'the suite starts the app with one command, `node app/server.js`, on a clean runner', 'CI', 'набор запускает приложение одной командой `node app/server.js` на чистой машине'],
  'NFR-6': ['not measured', 'response time is not asserted: shared CI runners make it flaky (spec 1.0, section 6)', 'не измеряется', 'время ответа не проверяется: на общих машинах CI это нестабильно (ТЗ 1.0, раздел 6)'],
  'NFR-7': ['CI', 'the regular run and the defect detectors use Chromium; the UI suite also runs in Firefox and WebKit (CI job cross-browser)', 'CI', 'обычный прогон и детекторы дефектов идут в Chromium; набор UI также проходит в Firefox и WebKit (задание CI cross-browser)'],
};

/**
 * Requirements of spec 3.0 whose stage has not been built yet: [stage, English note, Russian note].
 * They are shown as planned and do not fail the check; once a test covers one, the check asks to
 * remove it from here. The list empties as the stages are finished (docs/requirements-v3.md, section 9).
 */
const IN_PROGRESS = {
  'FR-26.4': ['K3', 'rollback after a failed move'],
  'FR-26.5': ['K3', 'ordered fast moves'],
  'UI-15': ['K2', 'board page'],
  'UI-16': ['K2', '"Move to" menu'],
  'UI-17': ['K2', 'move announcements'],
  'UI-18': ['K2', 'column counters'],
  'UI-19': ['K2', 'board at 375 px'],
};

/** Requirements split into parts, each part [English name, Russian name]; every part needs a test. */
const PARTS = {
  'FR-17.5': [['owner', 'владелец'], ['editor', 'редактор']],
};

function halves(file) {
  const text = readFileSync(join(ROOT, file), 'utf8');
  const [en, ru = ''] = text.split('<a id="ru"></a>');
  return { en, ru };
}

/** First table row per ID: [id, text, last cell]. Later rows (examples, traceability stubs) are ignored. */
function requirementRows(text) {
  const rows = new Map();
  for (const line of text.split('\n')) {
    const m = line.match(new RegExp(`^\\| (${ID}) \\| (.+?) \\|(?: (.*?) \\|)?`));
    if (m && !rows.has(m[1])) rows.set(m[1], { text: m[2], extra: m[3] ?? '' });
  }
  return rows;
}

const short = (text) => {
  const plain = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '').replace(/\|/g, '\\|');
  const sentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? plain;
  return sentence.length > 110 ? `${sentence.slice(0, 107).trimEnd()}…` : sentence;
};

function loadRequirements() {
  const list = [];
  for (const [file, spec] of [['docs/requirements.md', '1.0'], ['docs/requirements-v2.md', '2.0'], ['docs/requirements-v3.md', '3.0']]) {
    const { en, ru } = halves(file);
    const ruRows = requirementRows(ru);
    for (const [id, row] of requirementRows(en)) {
      list.push({ id, spec, en: short(row.text), ru: short(ruRows.get(id)?.text ?? row.text) });
    }
  }
  return list;
}

/** Planted defect → requirement IDs named in the "Feature" column of the catalog. */
function defectRequirements() {
  const map = new Map();
  for (const line of halves('docs/bug-catalog.md').en.split('\n')) {
    const m = line.match(/^\| ((?:SEC|FN)-\d+[a-z]?) \| [^|]+ \| ([^|]+) \|/);
    if (m) map.set(m[1], [...m[2].matchAll(new RegExp(ID, 'g'))].map((x) => x[0]));
  }
  return map;
}

function listTests() {
  const cli = join(ROOT, 'node_modules/@playwright/test/cli.js');
  const json = JSON.parse(
    execFileSync(process.execPath, [cli, 'test', '--list', '--reporter=json'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, BUGS: '', COVERAGE: '' },
    }),
  );
  const tests = [];
  const walk = (suite, titles) => {
    for (const child of suite.suites ?? []) walk(child, child.file === child.title ? titles : [...titles, child.title]);
    for (const spec of suite.specs ?? []) {
      tests.push({ file: `tests/${spec.file}`, line: spec.line, title: [...titles, spec.title].join(' › '), tags: spec.tags ?? [] });
    }
  };
  for (const suite of json.suites) walk(suite, []);
  // The json reporter lists a test once per project; the bugs project is the only one with tests/bugs.
  return [...new Map(tests.map((t) => [`${t.file}:${t.line}:${t.title}`, t])).values()];
}

function build() {
  const requirements = loadRequirements();
  const known = new Set(requirements.map((r) => r.id));
  const defects = defectRequirements();
  const tests = listTests();
  const byReq = new Map(requirements.map((r) => [r.id, []]));
  const byPart = new Map(Object.entries(PARTS).map(([id, parts]) => [id, new Map(parts.map(([part]) => [part, 0]))]));
  const unknownTags = new Set();
  for (const id of Object.keys(PARTS)) if (!known.has(id)) unknownTags.add(`${id} (PARTS in scripts/traceability.mjs)`);

  for (const test of tests) {
    const ids = new Set();
    for (const tag of test.tags) {
      // The JSON list gives tags without the leading "@".
      const m = tag.match(new RegExp(`^@?(${ID})(?::(.+))?$`));
      if (!m) continue;
      const [, id, part] = m;
      const parts = byPart.get(id);
      if (!known.has(id) || (part && !parts?.has(part))) unknownTags.add(`${tag.replace(/^@/, '')} (${test.file}:${test.line})`);
      else {
        ids.add(id);
        if (part) parts.set(part, parts.get(part) + 1);
      }
    }
    for (const m of test.title.matchAll(new RegExp(`\\b${ID}\\b`, 'g'))) if (known.has(m[0])) ids.add(m[0]);
    const detector = test.file.match(/^tests\/bugs\/((?:SEC|FN)-\d+[a-z]?)\.spec\.ts$/)?.[1];
    for (const id of detector ? defects.get(detector) ?? [] : []) if (known.has(id)) ids.add(id);
    for (const id of ids) byReq.get(id).push(test);
  }

  const rows = requirements.map((r) => {
    const found = byReq.get(r.id);
    const files = [...new Set(found.map((t) => t.file))].sort();
    const manual = NOT_AUTOMATED[r.id];
    const planned = IN_PROGRESS[r.id];
    const parts = PARTS[r.id]?.map(([en, ru]) => ({ en, ru, count: byPart.get(r.id).get(en) }));
    return { ...r, count: found.length, files, manual, planned, parts };
  });
  return { rows, tests, unknownTags: [...unknownTags] };
}

const isPartial = (r) => Boolean(r.parts?.some((p) => p.count === 0));

function fileLinks(files) {
  return files.map((f) => `[${f.replace(/^tests\//, '')}](../${f})`).join(', ');
}

function render({ rows, tests }) {
  const automated = rows.filter((r) => r.count > 0).length;
  const manual = rows.filter((r) => r.count === 0 && r.manual).length;
  const planned = rows.filter((r) => r.count === 0 && r.planned).length;
  const gaps = rows.filter((r) => r.count === 0 && !r.manual && !r.planned);
  const partial = rows.filter(isPartial).length;
  const table = (lang) => {
    const head =
      lang === 'en'
        ? '| ID | Spec | Requirement | Tests | Where |\n| --- | --- | --- | ---: | --- |'
        : '| ID | ТЗ | Требование | Тестов | Где |\n| --- | --- | --- | ---: | --- |';
    const lines = rows.map((r) => {
      const where = r.count
        ? fileLinks(r.files)
        : r.manual
          ? lang === 'en'
            ? `*${r.manual[0]}:* ${r.manual[1]}`
            : `*${r.manual[2]}:* ${r.manual[3]}`
          : r.planned
            ? lang === 'en'
              ? `*planned, stage ${r.planned[0]}*`
              : `*запланировано, этап ${r.planned[0]}*`
          : lang === 'en'
            ? '**not covered**'
            : '**не покрыто**';
      const parts = r.parts
        ? ` (${lang === 'en' ? 'parts' : 'части'}: ${r.parts.map((p) => `${lang === 'en' ? p.en : p.ru} ${p.count}`).join(' · ')})`
        : '';
      return `| ${r.id} | ${r.spec} | ${lang === 'en' ? r.en : r.ru} | ${r.count} | ${where}${parts} |`;
    });
    return [head, ...lines].join('\n');
  };

  return `<a id="en"></a>
**English** · [Русский](#ru)

# Requirement traceability

Generated by \`npm run traceability\` from the test list; do not edit by hand. CI runs \`npm run traceability:check\`, which fails when a requirement has no test and no stated reason, or when this file is out of date.

| | Count |
| --- | ---: |
| Requirements in [spec 1.0](requirements.md), [spec 2.0](requirements-v2.md) and [spec 3.0](requirements-v3.md) | ${rows.length} |
| Checked by automated tests | ${automated} |
| Checked another way (reason in the table) | ${manual} |
| Planned for a stage of spec 3.0 not built yet | ${planned} |
| Partly covered: a part of the requirement has no test | ${partial} |
| Not covered | ${gaps.length} |
| Playwright tests | ${tests.length} |

## How a test is linked to a requirement

1. A tag on the test or its group: \`test('…', { tag: '@FR-11.2' }, …)\`. Run all tests of one requirement with \`npx playwright test --grep @FR-11.2\`.
2. The requirement ID in the title: \`Password change (FR-13.2)\`.
3. The detector of a planted defect: the [defect catalog](bug-catalog.md) names the requirement each defect breaks, and in secure mode the detector asserts the correct behaviour.

A requirement that names several cases can be split into parts (\`PARTS\` in \`scripts/traceability.mjs\`); a test names its part in the tag, \`@FR-17.5:editor\`. The table shows the number of tests per part, and the check fails while a part has none.

"Tests" counts test cases, so a parameterised group counts once per case. A count is not a quality grade: what each test checks is in the test itself and in the [checklists](checklists/README.md).

## Requirements

${table('en')}

---

<a id="ru"></a>
[English](#requirement-traceability) · **Русский**

# Трассировка требований

Файл создаётся командой \`npm run traceability\` из списка тестов; вручную не править. CI запускает \`npm run traceability:check\`: проверка падает, если у требования нет ни теста, ни объяснения, или если файл устарел.

| | Сколько |
| --- | ---: |
| Требований в [ТЗ 1.0](requirements.md#ru), [ТЗ 2.0](requirements-v2.md#ru) и [ТЗ 3.0](requirements-v3.md#ru) | ${rows.length} |
| Проверяются автотестами | ${automated} |
| Проверяются иначе (причина в таблице) | ${manual} |
| Запланированы на ещё не сделанный этап ТЗ 3.0 | ${planned} |
| Покрыто частично: у части требования нет теста | ${partial} |
| Не покрыто | ${gaps.length} |
| Тестов Playwright | ${tests.length} |

## Как тест связан с требованием

1. Тег у теста или группы: \`test('…', { tag: '@FR-11.2' }, …)\`. Все тесты одного требования: \`npx playwright test --grep @FR-11.2\`.
2. Номер требования в названии: \`Password change (FR-13.2)\`.
3. Детектор встроенного дефекта: в [каталоге дефектов](bug-catalog.md#ru) указано, какое требование нарушает каждый дефект, а в защищённом режиме детектор проверяет правильное поведение.

Требование, в котором названо несколько случаев, можно разделить на части (\`PARTS\` в \`scripts/traceability.mjs\`); тест называет свою часть в теге: \`@FR-17.5:editor\`. Таблица показывает число тестов по каждой части, а проверка падает, пока у части нет теста.

«Тестов» — это число тест-кейсов: параметризованная группа считается по каждому случаю. Число не оценка качества: что именно проверяет тест, видно в самом тесте и в [чек-листах](checklists/README.md#ru).

## Требования

${table('ru')}
`;
}

const result = build();
const doc = render(result);
const gaps = result.rows.filter((r) => r.count === 0 && !r.manual && !r.planned);
const stale = result.rows.filter((r) => r.count > 0 && r.manual);
const built = result.rows.filter((r) => r.count > 0 && r.planned);
const partial = result.rows.filter(isPartial);

if (process.argv.includes('--check')) {
  const problems = [];
  if (gaps.length) problems.push(`No test and no reason: ${gaps.map((r) => r.id).join(', ')}`);
  if (partial.length) {
    const missing = partial.map((r) => `${r.id} (${r.parts.filter((p) => !p.count).map((p) => p.en).join(', ')})`);
    problems.push(`Parts without a test: ${missing.join('; ')}`);
  }
  if (stale.length) problems.push(`Now tested, remove from NOT_AUTOMATED: ${stale.map((r) => r.id).join(', ')}`);
  if (built.length) problems.push(`Now tested, remove from IN_PROGRESS: ${built.map((r) => r.id).join(', ')}`);
  if (result.unknownTags.length) problems.push(`Tags that name no requirement: ${result.unknownTags.join(', ')}`);
  const current = readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n');
  if (current !== doc) problems.push(`${relative(ROOT, OUT)} is out of date: run npm run traceability`);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`Traceability OK: ${result.rows.length} requirements, ${result.tests.length} tests.`);
} else {
  writeFileSync(OUT, doc);
  console.log(`Wrote ${relative(ROOT, OUT)}: ${result.rows.length} requirements, ${gaps.length} not covered.`);
  if (gaps.length) console.log(`Not covered: ${gaps.map((r) => r.id).join(', ')}`);
  if (result.unknownTags.length) console.log(`Unknown tags: ${result.unknownTags.join(', ')}`);
}
