---
name: pw-debug-test
description: Find out why a Playwright test fails, locally or in GitHub Actions, using the error, the trace and the app source. Use when a test is red or flaky. / Разобраться, почему падает тест Playwright, локально или в GitHub Actions.
argument-hint: <test title or file, or "ci" for the latest failed workflow run>
---

**English** · [Русский](#ru)

# Debug a failing Playwright test

## 1. Get the evidence

- **Local:** run the test with `npx playwright test <file> -g "<title>" --trace on`. Read the error and `test-results/**/error-context.md`.
- **CI:** `gh run list --workflow playwright.yml --status failure --limit 1`, then `gh run view <id> --log-failed`. Download the report with `gh run download <id> -n playwright-report`.
- For a trace: `npx playwright show-trace <trace.zip>`, or unzip it and read the actions and network entries.

## 2. Find the first divergence

- Name the first action whose result differs from what the test expects. Later errors are usually consequences.
- Check the page state at that step: what was rendered, which request was sent, what status it returned.
- Compare with the source of truth: `app/public/` for markup and texts, `app/server.js` for status codes and messages.

## 3. Classify

| Cause | Typical sign | Fix |
| --- | --- | --- |
| Test is wrong | Expected text or status differs from the code | Fix the test to match the requirement |
| App bug | Code contradicts the requirement or other endpoints | Report it; fix the app only if asked |
| Race or shared data | Passes alone, fails in parallel or on repeat | Unique data, scoped assertion, wait for a response |
| Environment | Port busy, browser missing, server not started | Fix setup, not the test |

## 4. Fix and verify

- Change the smallest thing that removes the cause. Never add `waitForTimeout` or loosen an assertion to hide a symptom.
- Run the test, then `--repeat-each=5`, then the whole project.
- Report the cause with the evidence (error line, trace step, request), the fix and the run output.

---

<a id="ru"></a>
[English](#debug-a-failing-playwright-test) · **Русский**

# Отладка упавшего теста Playwright

## 1. Собрать доказательства

- **Локально:** запустить тест командой `npx playwright test <файл> -g "<название>" --trace on`. Прочитать ошибку и `test-results/**/error-context.md`.
- **CI:** `gh run list --workflow playwright.yml --status failure --limit 1`, затем `gh run view <id> --log-failed`. Скачать отчёт: `gh run download <id> -n playwright-report`.
- Trace: `npx playwright show-trace <trace.zip>` или распаковать архив и прочитать действия и сетевые запросы.

## 2. Найти первое расхождение

- Назвать первое действие, результат которого отличается от ожидаемого тестом. Следующие ошибки обычно его последствия.
- Проверить состояние страницы на этом шаге: что отрисовано, какой запрос ушёл, какой статус вернулся.
- Сверить с источником истины: `app/public/` — разметка и тексты, `app/server.js` — коды ответов и сообщения.

## 3. Определить причину

| Причина | Типичный признак | Исправление |
| --- | --- | --- |
| Неправ тест | Ожидаемый текст или статус расходится с кодом | Привести тест к требованию |
| Баг приложения | Код противоречит требованию или другим эндпоинтам | Сообщить; приложение править только по просьбе |
| Гонка или общие данные | Один проходит, падает параллельно или при повторе | Уникальные данные, проверка в своём элементе, ожидание ответа |
| Окружение | Порт занят, нет браузера, сервер не запущен | Чинить окружение, а не тест |

## 4. Исправить и проверить

- Менять самое малое, что убирает причину. Никогда не добавлять `waitForTimeout` и не ослаблять проверку, чтобы спрятать симптом.
- Запустить тест, затем `--repeat-each=5`, затем весь проект.
- В отчёте: причина с доказательствами (строка ошибки, шаг trace, запрос), исправление и вывод прогона.
