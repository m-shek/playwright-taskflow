**English** · [Русский](#ru)

# Test checklists

Checklists for current TaskFlow. Use secure mode with BUGS unset except for the planted-defect workflow. They complement [requirements 1.0](../requirements.md), [requirements 2.0](../requirements-v2.md), [CLAUDE.md](../../CLAUDE.md) and the [catalogue](../bug-catalog.md).

| ID | Checklist | Purpose and timing |
| --- | --- | --- |
| CL-INDEX-01 | [smoke.md](smoke.md) | A 10–15 minute pass after starting a build or before a demo; use regression rows to investigate failures. |
| CL-INDEX-02 | [regression.md](regression.md) | Feature regression before release and around changed areas; requirements and verified automated test titles, or manual-only reasons. |
| CL-INDEX-03 | [new-defect.md](new-defect.md) | Before adding bug(ID); collect secure, hunt, every-ID isolation and report-count evidence. |
| CL-INDEX-04 | [test-design.md](test-design.md) | When writing/reviewing scenarios; questions and concrete API/UI/detector examples for each technique. |
| CL-INDEX-05 | [pull_request_template.md](../../.github/pull_request_template.md) | Before PR review; record validation and documentation work. |

## How to use the links

Stable CL IDs identify manual checks, not Playwright test IDs. Record pass/fail/blocked, build/branch, browser, date, inputs and evidence per ID; link findings to the CL ID and requirement. Both language halves share IDs: one result covers both. For targeted changes select affected rows plus smoke and record skipped scope.

Automated by links name a spec and exact test title or unique title fragment. Locate it by source search; when changing automation run the matching project/spec, for example `npm run test:api -- tests/api/users.api.spec.ts`. A link proves related coverage, not the whole manual row. API tests, UI tests and bug detectors count as automation; use Manual only with a reason when no automated test covers the row.

The generated [requirement-to-tests table](../traceability.md) is regenerated with `npm run traceability`; tests carry requirement tags, so `npx playwright test --grep @FR-11.2` runs every test of one requirement. Code coverage: `npm run test:coverage` writes `coverage/server/index.html` and `coverage/pages/index.html`.

Secure detectors pass normally. In hunt, detects(ID) marks enabled detectors as expected failures: a green hunt means the consequence assertion actually failed. See new-defect.md for isolation and report checks. Test names and counts change: re-verify links when editing checklists instead of copying historical suite totals.

---

<a id="ru"></a>
[English](#test-checklists) · **Русский**

# Чеклисты тестирования

Чеклисты текущего TaskFlow. Безопасный режим без BUGS, кроме процесса добавления встроенных дефектов. Дополняют [ТЗ 1.0](../requirements.md), [ТЗ 2.0](../requirements-v2.md), [CLAUDE.md](../../CLAUDE.md) и [каталог](../bug-catalog.md).

| ID | Чеклист | Назначение и момент проверки |
| --- | --- | --- |
| CL-INDEX-01 | [smoke.md](smoke.md) | Основные сценарии за 10–15 минут после запуска сборки или перед демонстрацией; ошибки уточнять по регрессии. |
| CL-INDEX-02 | [regression.md](regression.md) | Регрессия перед выпуском и в затронутых областях; требования и проверенные названия автотестов либо причины ручной проверки. |
| CL-INDEX-03 | [new-defect.md](new-defect.md) | Перед новой веткой bug(ID); собрать результаты безопасного прогона, охоты, изоляции всех ID и сверки отчёта. |
| CL-INDEX-04 | [test-design.md](test-design.md) | При написании/ревью сценариев; вопросы и примеры API-, UI-тестов и детекторов для каждой техники. |
| CL-INDEX-05 | [pull_request_template.md](../../.github/pull_request_template.md) | Перед ревью PR; зафиксировать проверки и изменения документации. |

## Как пользоваться ссылками

Постоянные CL-ID обозначают ручные проверки, а не ID Playwright. Для каждого ID записывать результат (пройдено/ошибка/блокировано), сборку/ветку, браузер, дату, входы и доказательства; находку связать с CL-ID и требованием. В языковых частях одинаковые ID: одного результата достаточно для обеих. При точечной правке выбирать затронутые строки и smoke; отмечать пропущенную область.

В колонке автоматизации ссылка на spec с точным названием или уникальным фрагментом теста. Найти его поиском по исходнику; при правке автоматизации запускать соответствующий проект/spec, например `npm run test:api -- tests/api/users.api.spec.ts`. Ссылка подтверждает связанную часть покрытия, но не заменяет всю ручную строку. API-тесты, UI-тесты и детекторы считаются автоматизацией; «Только вручную» с причиной указывать при отсутствии автотеста для строки.

Сгенерированная [таблица «требование → тесты»](../traceability.md#ru) обновляется командой `npm run traceability`; тесты содержат теги требований, поэтому `npx playwright test --grep @FR-11.2` запускает все тесты одного требования. Покрытие кода: `npm run test:coverage` создаёт `coverage/server/index.html` и `coverage/pages/index.html`.

В безопасном режиме детекторы проходят обычно. В охоте detects(ID) помечает включённый детектор как ожидаемое падение: зелёный итог означает реальное падение проверки последствия. Изоляция и сверка отчётов описаны в new-defect.md. Названия и числа тестов могут меняться: при правке чеклистов заново сверять ссылки, не копировать историческое число тестов.
