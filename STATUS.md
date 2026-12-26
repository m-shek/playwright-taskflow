**English** · [Русский](#ru)

# TaskFlow — status and next steps

Updated: **2026-12-26**. Branch: `fix/review-2026-12` (not merged yet).

## Review of 2026-12

Codex reviewed the app, the MCP server and CI; Claude reviewed the tests, utilities and documents, verified all twelve Codex findings against the code and fixed them. Decisions and reasons: [DECISIONS.md](DECISIONS.md).

| Area | Change |
| --- | --- |
| Avatar by URL | IPv6 transition ranges refused; one 5 s budget including DNS; refused answers cut off instead of drained |
| Password reset | At most three live links per account (FR-19.4); used and expired rows deleted |
| Summary | "Today" by profile zone first (FR-17.2), as the task list already did |
| Names | Control and text-direction characters refused in usernames, display names and file names |
| Downloads | `Cache-Control: private, no-store`; If-Match compares the tag exactly |
| Task page | Bound to the session it was opened with (UI-13) |
| MCP server | Process trees stopped; a closed stdin shuts the server down |
| CI and dependencies | Actions pinned to SHAs; Playwright 1.66.1, TypeScript 7.1.2, MCP SDK 2.6.0 (replaces Dependabot PRs #8–#11) |
| Tests | 25 new tests; CSS locators replaced by test ids; FN-12 detector waits for the page before typing |

## Validation

Author self-check on Windows, Node.js 26.15.0, Chromium through Playwright 1.66.1. Codex reviews the diff separately.

- TypeScript: `npm run typecheck` — passed.
- Secure suite: `npx playwright test --workers=2 --retries=0 --fail-on-flaky-tests` — 532 passed.
- Hunt: `npm run test:hunt -- all --workers=2` — 47 of 47 enabled defects caught.
- Isolation of the detectors touched by the change (SEC-05a/b, SEC-07a/b, SEC-08, SEC-09, SEC-10c, SEC-11b, FN-03, FN-07, FN-12, FN-16, FN-20) — caught, others green.
- Reverse check: every new test fails on the code from `main` (22 API, 2 UI, 2 MCP); tests that only guard normal behaviour pass there, as intended.
- MCP: `npm run test:mcp` — 26 passed; report verdicts: `npm run test:report` — 10 passed.
- `npm audit` — 0 vulnerabilities; actionlint 1.7.12 — passed; Markdown links — none broken.

Linux and macOS process-group handling in the MCP server is covered by CI only (it runs on Ubuntu), not by a local run.

## Earlier work

Stages 1–7 and the maintenance of 2026-12-14 are merged and published: [secure report](https://m-shek.github.io/playwright-taskflow/), [defect evidence](https://m-shek.github.io/playwright-taskflow/bug-report.html). Independent review gaps from that time remain for stages 2 and 6 and the end of stage 3; this review covered the current code as a whole, not those stages one by one.

## Next priorities

1. Review and merge `fix/review-2026-12`.
2. Decide on the open items in [docs/backlog.md](docs/backlog.md#5-open-after-the-review-of-2026-12), especially the draft typed in the first moment.
3. Assess the planned SEC-18 and FN-11: implement with deterministic detectors, or document why they are deferred.
4. Specify kanban F-01 as the next feature; implementation begins after the requirements are agreed.

---

<a id="ru"></a>
[English](#taskflow--status-and-next-steps) · **Русский**

# TaskFlow — состояние и следующие шаги

Обновлено: **26.12.2026**. Ветка: `fix/review-2026-12` (ещё не слита).

## Ревью 12.2026

Codex проверил приложение, MCP-сервер и CI; Claude проверил тесты, утилиты и документы, сверил все двенадцать находок Codex с кодом и исправил их. Решения и причины — в [DECISIONS.md](DECISIONS.md).

| Область | Изменение |
| --- | --- |
| Аватар по ссылке | Переходные диапазоны IPv6 отклоняются; один бюджет 5 с вместе с DNS; отклонённые ответы обрываются, а не дочитываются |
| Сброс пароля | Не больше трёх действующих ссылок на аккаунт (FR-19.4); использованные и просроченные записи удаляются |
| Сводка | «Сегодня» сначала по поясу профиля (FR-17.2), как уже работал список задач |
| Имена | Управляющие символы и символы смены направления текста отклоняются в именах пользователей, отображаемых именах и именах файлов |
| Скачивание | `Cache-Control: private, no-store`; If-Match сравнивает тег точно |
| Страница задачи | Привязана к сессии, с которой открыта (UI-13) |
| MCP-сервер | Деревья процессов останавливаются; закрытый stdin завершает сервер |
| CI и зависимости | Actions закреплены на SHA; Playwright 1.66.1, TypeScript 7.1.2, MCP SDK 2.6.0 (заменяет PR Dependabot №8–№11) |
| Тесты | 25 новых тестов; CSS-локаторы заменены на test id; детектор FN-12 ждёт готовности страницы перед вводом |

## Проверки

Самопроверка автором на Windows, Node.js 26.15.0, Chromium через Playwright 1.66.1. Codex отдельно проверяет изменения.

- TypeScript: `npm run typecheck` — успешно.
- Безопасный режим: `npx playwright test --workers=2 --retries=0 --fail-on-flaky-tests` — 532 теста прошли.
- Охота: `npm run test:hunt -- all --workers=2` — пойманы все 47 включённых дефектов.
- Изоляция детекторов, затронутых изменениями (SEC-05a/b, SEC-07a/b, SEC-08, SEC-09, SEC-10c, SEC-11b, FN-03, FN-07, FN-12, FN-16, FN-20) — пойманы, остальные зелёные.
- Проверка от обратного: каждый новый тест падает на коде из `main` (22 API, 2 UI, 2 MCP); тесты, охраняющие обычное поведение, там проходят, как и должны.
- MCP: `npm run test:mcp` — 26 прошли; результаты витрины: `npm run test:report` — 10 прошли.
- `npm audit` — 0 уязвимостей; actionlint 1.7.12 — успешно; ссылки Markdown — битых нет.

Работа с группами процессов в Linux и macOS в MCP-сервере проверяется только в CI (он работает на Ubuntu), локально не запускалась.

## Прошлые работы

Этапы 1–7 и доработки 14.12.2026 слиты и опубликованы: [безопасный отчёт](https://m-shek.github.io/playwright-taskflow/), [витрина дефектов](https://m-shek.github.io/playwright-taskflow/bug-report.html). Пробелы независимого ревью тех этапов остаются для этапов 2 и 6 и конца этапа 3; это ревью охватило текущий код целиком, а не эти этапы по отдельности.

## Следующие приоритеты

1. Проверить и слить `fix/review-2026-12`.
2. Решить по открытым пунктам в [docs/backlog.md](docs/backlog.md#5-открыто-после-ревью-122026), прежде всего по черновику, набранному в первый момент.
3. Оценить планы SEC-18 и FN-11: реализовать с детерминированными детекторами либо зафиксировать причину переноса.
4. Описать канбан F-01 как следующую функцию; реализация — после согласования требований.
