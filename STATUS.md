**English** · [Русский](#ru)

# TaskFlow — status and next steps

Updated: **2026-12-14**. Branch: `main`.

## MCP server for AI agents

Branch `feature/mcp-server`: [`mcp/server.mjs`](mcp/server.mjs) on MCP TypeScript SDK v2 with tools `run_detectors`, `start_app`, `stop_app`, three resources and two prompts; unit and end-to-end tests run in CI. Dependabot PRs #4 and #5 were merged on 2026-12-14. See the README section "MCP server for AI agents".

## Done: merged and published

Maintenance PR [#3](https://github.com/m-shek/playwright-taskflow/pull/3) was merged into `main` on 2026-12-14; it replaced PR #2, which was closed. CI on `main` passed, and GitHub Pages serves the [secure report](https://m-shek.github.io/playwright-taskflow/) and the [defect evidence](https://m-shek.github.io/playwright-taskflow/bug-report.html) with 47 of 47 enabled defects caught.

| Work | Result |
| --- | --- |
| Bilingual documentation, parts 1 and 2 | Merged, including requirements, backlog, manual bug reports and findings |
| R-13 early-input counters | Existing draft restoration already handles the case; regression test retained without redundant app changes |
| R-14 CSP on CRLF/CR input | Normalization implemented; unit regression and real Chromium execution checked |
| Stage 7 defect evidence | HTML + JSON generated from actual results for all 47 executable defects, with search and state filters |
| CI evidence publication | Secure and hunt reports are published together after both jobs pass; working on `main` and GitHub Pages |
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

This is not independent review: recorded gaps remain for stages 2 and 6 and completion of the interrupted stage 3 review.

## Next priorities

1. Complete independent review of stages 2, 3 and 6 without changing historical review records into claims of success.
2. Assess the planned SEC-18 and FN-11 entries: implement with deterministic detectors, or document why they are deferred. They are not in the 47 implemented defects.
3. Specify kanban F-01 as the proposed next feature: columns/status mapping, persistence of positions, permissions, concurrent moves, network failure behaviour and WIP limits. Implementation begins after requirements are agreed; subtasks and recurring tasks remain alternatives in the backlog.

Decisions and scope: [DECISIONS.md](DECISIONS.md). Feature candidates: [docs/backlog.md](docs/backlog.md).

---

<a id="ru"></a>
[English](#taskflow--status-and-next-steps) · **Русский**

# TaskFlow — состояние и следующие шаги

Обновлено: **14.12.2026**. Ветка: `main`.

## MCP-сервер для AI-агентов

Ветка `feature/mcp-server`: [`mcp/server.mjs`](mcp/server.mjs) на MCP TypeScript SDK v2 с инструментами `run_detectors`, `start_app`, `stop_app`, тремя ресурсами и двумя промптами; unit- и сквозной тесты идут в CI. PR Dependabot №4 и №5 слиты 14.12.2026. Подробнее — раздел README «MCP-сервер для AI-агентов».

## Сделано: слито и опубликовано

Рабочий PR [№3](https://github.com/m-shek/playwright-taskflow/pull/3) слит в `main` 14.12.2026; он заменил PR №2, который закрыт. CI на `main` прошёл, GitHub Pages отдаёт [безопасный отчёт](https://m-shek.github.io/playwright-taskflow/) и [витрину дефектов](https://m-shek.github.io/playwright-taskflow/bug-report.html): поймано 47 из 47 включённых дефектов.

| Работа | Результат |
| --- | --- |
| Двуязычная документация, части 1 и 2 | Слиты в main, включая требования, бэклог, ручные карточки багов и находки |
| R-13, ранний ввод и счётчики | Уже исправлено восстановлением черновика; регрессионный тест сохранён без дублирования кода приложения |
| R-14, CSP для CRLF/CR | Нормализация реализована; проверена регрессия и выполнение скриптов в Chromium |
| Витрина этапа 7 | HTML + JSON по фактическим результатам всех 47 исполняемых дефектов, с поиском и фильтрами |
| Публикация результатов CI | Безопасный отчёт и охота публикуются вместе после успеха обоих заданий; работает на `main` и GitHub Pages |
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

Эта проверка не является независимым ревью: остаются этапы 2 и 6, а также завершение прерванного ревью этапа 3.

## Следующие приоритеты

1. Завершить независимое ревью этапов 2, 3 и 6, сохранив достоверную историю проверок.
2. Оценить планы SEC-18 и FN-11: реализовать с детерминированными детекторами либо зафиксировать причину переноса. В число 47 реализованных дефектов они не входят.
3. Описать канбан F-01 как предложение следующей функции: колонки и статусы, сохранение позиций, права, одновременные перемещения, сбои сети и WIP-лимиты. Реализация — после согласования требований; подзадачи и повторения остаются альтернативами в бэклоге.

Решения и границы: [DECISIONS.md](DECISIONS.md). Кандидаты функций: [docs/backlog.md](docs/backlog.md).
