**English** · [Русский](#ru)

# TaskFlow — status and next steps

Updated: **2026-12-14**. Working branch: `maintenance/finish-roadmap-20261214`.

## Ready for review; merge and Pages release pending

| Work | Result |
| --- | --- |
| Bilingual documentation, parts 1 and 2 | Integrated locally, including requirements, backlog, manual bug reports and findings |
| R-13 early-input counters | Existing draft restoration already handles the case; regression test retained without redundant app changes |
| R-14 CSP on CRLF/CR input | Normalization implemented; unit regression and real Chromium execution checked |
| Stage 7 defect evidence | HTML + JSON generated from actual results for all 47 executable defects, with search and state filters |
| CI evidence publication | Workflow prepared to publish secure and hunt reports together after both jobs pass; remote execution is checked on the maintenance PR |
| Dependency checks | Local audit clean; CI audit and Dependabot configuration added |
| Backlog and catalogue | Idea IDs separated from executable IDs; SEC-18 and FN-11 explicitly marked planned |

## Validation

Author self-check on Windows, Node.js 26.15.0, Chromium through Playwright:

- TypeScript: `npm run typecheck` — passed.
- Report verdicts: `npm run test:report` — 10 passed.
- Secure suite: `npx playwright test --workers=2 --retries=0 --fail-on-flaky-tests` — 507 passed.
- Hunt: `npm run test:hunt -- all --workers=2` — 58 passed; all 47 enabled defects caught; zero missed, errors or untested rows.
- Incomplete hunt: enable all but select SEC-04 only — exit 1, one caught and 46 not tested, as required.
- CSP mutation: remove newline normalization — CRLF and CR fail, LF passes; original code restored afterward.
- HTML: search, result filtering, 375 px viewport, no browser script errors — passed.
- Browser CSP check: inline scripts execute with LF, CRLF and lone CR — passed.
- `npm ci` reported zero dependency vulnerabilities.
- GitHub Actions workflow: actionlint 1.7.12 — passed; local Markdown file links and Git whitespace checks — passed.

Generated local evidence: `bug-report/bug-report.html` and `bug-report/results.json`; secure test report: `playwright-report/index.html`. Generated files and local verification logs are ignored by Git.

Commit, branch publication and PR creation were approved on 2026-12-14. The prepared workflow is checked on the maintenance PR; Pages deployment still requires a merge to main. This is not independent review: recorded gaps remain for stages 2 and 6 and completion of the interrupted stage 3 review.

## Next priorities

1. Review the consolidated maintenance PR, which includes existing PR #2 and the second bilingual documentation branch. Do not close or merge existing PRs before the replacement is accepted.
2. Verify the remote workflow, artifact download and GitHub Pages links. Update the repository description (it still says 228 tests / 13 defects) to match verified counts.
3. Complete independent review of stages 2, 3 and 6 without changing historical review records into claims of success.
4. Assess the planned SEC-18 and FN-11 entries: implement with deterministic detectors, or document why they are deferred. They are not in the 47 implemented defects.
5. Specify kanban F-01 as the proposed next feature: columns/status mapping, persistence of positions, permissions, concurrent moves, network failure behaviour and WIP limits. Implementation begins after requirements are agreed; subtasks and recurring tasks remain alternatives in the backlog.

Decisions and scope: [DECISIONS.md](DECISIONS.md). Feature candidates: [docs/backlog.md](docs/backlog.md).

---

<a id="ru"></a>
[English](#taskflow--status-and-next-steps) · **Русский**

# TaskFlow — состояние и следующие шаги

Обновлено: **14.12.2026**. Рабочая ветка: `maintenance/finish-roadmap-20261214`.

## Готово к ревью; слияние и выпуск Pages ожидаются

| Работа | Результат |
| --- | --- |
| Двуязычная документация, части 1 и 2 | Объединены локально, включая требования, бэклог, ручные карточки багов и находки |
| R-13, ранний ввод и счётчики | Уже исправлено восстановлением черновика; регрессионный тест сохранён без дублирования кода приложения |
| R-14, CSP для CRLF/CR | Нормализация реализована; проверена регрессия и выполнение скриптов в Chromium |
| Витрина этапа 7 | HTML + JSON по фактическим результатам всех 47 исполняемых дефектов, с поиском и фильтрами |
| Публикация результатов CI | Подготовлен совместный выпуск безопасного отчёта и охоты после успеха обоих заданий; удалённый запуск проверяется в рабочем PR |
| Проверки зависимостей | Локальный аудит чистый; добавлены аудит в CI и конфигурация Dependabot |
| Бэклог и каталог | Идеи отделены от исполняемых идентификаторов; SEC-18 и FN-11 явно помечены как планы |

## Проверки

Самопроверка автором на Windows, Node.js 26.15.0, Chromium через Playwright:

- TypeScript: `npm run typecheck` — успешно.
- Результаты витрины: `npm run test:report` — 10 тестов прошли.
- Безопасный режим: `npx playwright test --workers=2 --retries=0 --fail-on-flaky-tests` — 507 тестов прошли.
- Охота: `npm run test:hunt -- all --workers=2` — 58 проверок прошли; пойманы все 47 включённых дефектов, нет пропусков, ошибок и непроверенных строк.
- Неполная охота: включены все дефекты, выбран только SEC-04 — код выхода 1, один пойман, 46 не проверены, как и требуется.
- Мутация CSP: без нормализации CRLF и CR падают, LF проходит; затем исходный код восстановлен.
- HTML: поиск, фильтры, ширина 375 px и отсутствие ошибок скриптов — проверено.
- CSP в браузере: скрипты с LF, CRLF и одиночным CR выполняются — проверено.
- `npm ci` сообщил об отсутствии уязвимостей зависимостей.
- Workflow GitHub Actions: actionlint 1.7.12 — успешно; локальные ссылки Markdown и пробельные ошибки Git — проверены.

Локальные результаты: `bug-report/bug-report.html`, `bug-report/results.json`; безопасный отчёт тестов: `playwright-report/index.html`. Сформированные файлы и локальные журналы проверок исключены из Git.

Коммит, публикация ветки и создание PR согласованы 14.12.2026. Подготовленный workflow проверяется в рабочем PR; выпуск Pages требует слияния в main. Эта проверка не является независимым ревью: остаются этапы 2 и 6, а также завершение прерванного ревью этапа 3.

## Следующие приоритеты

1. Провести ревью объединённого PR, который включает PR №2 и вторую часть двуязычной документации. Старые PR не закрывать и не сливать до принятия замены.
2. Проверить удалённый workflow, скачивание артефактов и ссылки GitHub Pages. Обновить описание репозитория: там до сих пор 228 тестов и 13 дефектов.
3. Завершить независимое ревью этапов 2, 3 и 6, сохранив достоверную историю проверок.
4. Оценить планы SEC-18 и FN-11: реализовать с детерминированными детекторами либо зафиксировать причину переноса. В число 47 реализованных дефектов они не входят.
5. Описать канбан F-01 как предложение следующей функции: колонки и статусы, сохранение позиций, права, одновременные перемещения, сбои сети и WIP-лимиты. Реализация — после согласования требований; подзадачи и повторения остаются альтернативами в бэклоге.

Решения и границы: [DECISIONS.md](DECISIONS.md). Кандидаты функций: [docs/backlog.md](docs/backlog.md).
