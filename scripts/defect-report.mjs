import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export function buildDefectReport({ catalog, enabled, tests, status, generatedAt = new Date().toISOString() }) {
  const rows = Object.entries(catalog).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([id, description]) => {
    const matches = tests.filter((test) => test.id === id);
    const test = matches[0];
    const active = enabled.has(id);
    let state = 'not-tested';
    if (matches.length > 1) state = 'error';
    else if (test && test.results.length && test.results.at(-1).status !== 'skipped') {
      const result = test.results.at(-1);
      const annotated = test.annotations.some((annotation) => annotation.type === 'detects' && annotation.description === id);
      if (active && annotated && test.expectedStatus === 'failed' && test.outcome === 'expected' && test.results.length === 1 && result.status === 'failed') state = 'caught';
      else if (active && result.status === 'passed') state = 'missed';
      else if (!active && annotated && test.expectedStatus === 'passed' && test.outcome === 'expected' && test.results.every((result) => result.status === 'passed')) state = 'secure-pass';
      else state = 'error';
    }
    return {
      id, description, enabled: active, state,
      registry: test?.title.match(/^\[[^·\]]+·\s*([^\]]+)\]/)?.[1].trim() ?? 'See catalogue / См. каталог',
      source: test?.source ?? `tests/bugs/${id}.spec.ts`,
      title: test?.title ?? '',
    };
  });
  const count = (state) => rows.filter((row) => row.state === state).length;
  const complete = status === 'passed' && rows.every((row) => enabled.size ? !row.enabled || row.state === 'caught' : row.state === 'secure-pass');
  return {
    generatedAt, mode: enabled.size ? 'hunt' : 'secure', runStatus: status, complete,
    summary: { catalogued: rows.length, enabled: enabled.size, caught: count('caught'), missed: count('missed'), errors: count('error'), notTested: count('not-tested'), securePass: count('secure-pass') },
    rows,
  };
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const labels = {
  caught: 'Caught / Пойман', missed: 'Missed / Не пойман', error: 'Error / Ошибка',
  'not-tested': 'Not tested / Не проверен', 'secure-pass': 'Secure pass / Без дефекта: пройден',
};

export function renderDefectReport(report) {
  const h = escapeHtml;
  const rows = report.rows.map((row) => `<tr data-state="${h(row.state)}"><th scope="row">${h(row.id)}</th><td>${h(row.description)}</td><td>${h(row.registry)}</td><td><a href="https://github.com/m-shek/playwright-taskflow/blob/main/${h(row.source)}">${h(row.source)}</a><br><small>${h(row.title)}</small></td><td><span class="badge ${h(row.state)}">${h(labels[row.state])}</span></td></tr>`).join('\n');
  const verdict = report.mode === 'hunt'
    ? `${report.summary.caught} / ${report.summary.enabled} enabled defects caught / включённых дефектов поймано`
    : `${report.summary.securePass} / ${report.summary.catalogued} detectors pass in secure mode / детекторов прошли без дефектов`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TaskFlow — defect evidence / результаты детекторов</title>
<style>
:root{color-scheme:light dark;--bg:#101827;--fg:#e5edf6;--muted:#b1bed0;--panel:#1a2638;--line:#40506a;--link:#93c5fd}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:clamp(16px,4vw,48px)}h1{font-size:clamp(26px,4vw,42px);line-height:1.2;margin:12px 0}.eyebrow{color:var(--link);letter-spacing:.08em}a{color:var(--link);overflow-wrap:anywhere}small,.meta{color:var(--muted)}.verdict{border-left:5px solid #fbbf24;background:var(--panel);padding:20px;margin:28px 0}.verdict.complete{border-color:#6ee7b7}.stats{display:flex;gap:16px;flex-wrap:wrap}.stats p{margin:0;background:var(--panel);padding:16px;flex:1;min-width:145px}.stats strong{display:block;font-size:28px}form{display:flex;gap:16px;flex-wrap:wrap;margin:28px 0}label{display:grid;gap:6px;min-width:0;max-width:100%}input,select{max-width:100%;font:inherit;padding:10px;background:var(--panel);color:var(--fg);border:1px solid var(--line);border-radius:6px}input{width:min(100%,390px)}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:14px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}thead{background:var(--panel)}td:nth-child(2){min-width:230px}td:nth-child(4){min-width:260px}.badge{display:inline-block;border-radius:5px;padding:4px 8px;white-space:nowrap;background:#3b465a}.caught,.secure-pass{color:#a7f3d0;background:#123e35}.missed,.error{color:#fecaca;background:#5b202e}.not-tested{color:#fde68a;background:#4b3b12}[hidden]{display:none!important}footer{margin-top:32px;border-top:1px solid var(--line);padding-top:20px}@media print{:root{--bg:white;--fg:black;--muted:#333;--panel:#eee;--line:#aaa;--link:#123}form{display:none}.table-wrap{overflow:visible}tr{break-inside:avoid}th,td{padding:6px}.badge{white-space:normal}}
</style></head><body><main><div class="eyebrow">TASKFLOW · TEST EVIDENCE</div><h1>Defects and their detectors<br><span lang="ru">Дефекты и их детекторы</span></h1>
<p class="meta">${h(report.generatedAt)} · ${h(report.mode)} · Run / Прогон: ${h(report.runStatus)}</p>
<section aria-label="Run verdict / Итог прогона" class="verdict${report.complete ? ' complete' : ''}"><strong>${h(verdict)}</strong><p>${report.complete ? 'Complete for this mode / Проверка этого режима завершена' : 'Incomplete or failed run / Неполный или неуспешный прогон'}</p></section>
<div class="stats"><p><strong>${report.summary.catalogued}</strong>Catalogued / В каталоге</p><p><strong>${report.summary.caught}</strong>Caught / Поймано</p><p><strong>${report.summary.missed}</strong>Missed / Не поймано</p><p><strong>${report.summary.errors}</strong>Errors / Ошибки</p><p><strong>${report.summary.notTested}</strong>Not tested / Не проверено</p></div>
<p>A caught defect means one annotated detector failed as expected, without retries. A passing detector with its defect enabled is missed. Secure-mode passes do not prove a defect was caught.<br><span lang="ru">Дефект считается пойманным, когда единственный детектор с отметкой detects ожидаемо упал без повторов. Прошедший тест при включённом дефекте означает пропуск. Успех в безопасном режиме не означает, что дефект пойман.</span></p>
<form role="search" onsubmit="return false"><label>Search / Поиск<input id="search" type="search" placeholder="ID, registry, description"></label><label>Result / Результат<select id="state"><option value="">All / Все</option>${Object.entries(labels).map(([key, label]) => `<option value="${h(key)}">${h(label)}</option>`).join('')}</select></label></form>
<p id="visible" aria-live="polite">${report.rows.length} rows / строк</p><div class="table-wrap"><table><caption>Registry → detector → observed result / Реестр → детектор → результат</caption><thead><tr><th scope="col">ID</th><th scope="col">Defect / Дефект</th><th scope="col">Registry or class / Реестр или класс</th><th scope="col">Detector / Детектор</th><th scope="col">Result / Результат</th></tr></thead><tbody>${rows}</tbody></table></div>
<footer><a href="${h(report.playwrightReportUrl ?? '../playwright-report/index.html')}">Playwright report / Отчёт Playwright</a> · <a href="results.json">JSON evidence / Результаты JSON</a> · <a href="https://github.com/m-shek/playwright-taskflow">Source / Исходники</a><p>Generated from this run, not stored claims. Planned defects without implementations are excluded.<br><span lang="ru">Сформировано из этого прогона. Запланированные, но не реализованные дефекты не включены.</span></p></footer>
</main><script>
const search=document.getElementById('search');const state=document.getElementById('state');const rows=[...document.querySelectorAll('tbody tr')];function filter(){const query=search.value.toLocaleLowerCase();let shown=0;for(const row of rows){row.hidden=!!((state.value&&row.dataset.state!==state.value)||!row.textContent.toLocaleLowerCase().includes(query));if(!row.hidden)shown++;}document.getElementById('visible').textContent=shown+' / '+rows.length+' rows / строк';}search.addEventListener('input',filter);state.addEventListener('change',filter);
</script></body></html>`;
}

export async function writeDefectReport(report, directory) {
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'bug-report.html'), renderDefectReport(report));
  await writeFile(join(directory, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}
