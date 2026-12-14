---
name: pw-new-test
description: Write a new Playwright test for TaskFlow from a user scenario or a test case. Use when asked to add, automate or cover a scenario with a UI or API test. / Новый тест Playwright для TaskFlow по сценарию или тест-кейсу.
argument-hint: <scenario steps or test case text>
---

**English** · [Русский](#ru)

# New Playwright test

Input: a scenario in plain words or a test case. If none was given, ask for it.

## 1. Check what exists

- Search `tests/` for tests of the same feature. If the scenario is already covered, say so and stop.
- Note the patterns used next to it: fixtures, data builders, describe names.

## 2. Read the application code

- Find the page in `app/public/` and the endpoint in `app/server.js` that the scenario uses.
- Write down the exact accessible names, labels, messages and validation limits (`LIMITS`). Expected results come from the code or the requirement, never from a guess.
- If an element has no usable locator, add an `aria-label` or `data-testid` to the page and mention it in the report.

## 3. Write the test

- Follow `.claude/rules/playwright-scripting.md` and the test conventions in `CLAUDE.md`.
- Pick the project by what is being tested: `tests/api` for contract and validation, `tests/ui` for user flows.
- Arrange through the API when setup is not the subject of the test.
- One user flow per test, unique data, assertions scoped to the owning element.

## 4. Verify

1. Run only the new test: `npx playwright test <file> -g "<title>"`.
2. If it fails, find the cause from the error and trace (`npx playwright show-trace`) before changing anything. Decide whether the test or the app is wrong; do not weaken the assertion to make it pass.
3. Run it again with `--repeat-each=5` to catch flakiness.
4. Prove the test can fail: break the expected value or the app behaviour for a moment, confirm the failure, then revert.
5. Run `npm run typecheck`.

## 5. Report

Show the diff, the run output, the flakiness result and the mutation check. List anything you could not verify.

---

<a id="ru"></a>
[English](#new-playwright-test) · **Русский**

# Новый тест Playwright

Вход: сценарий своими словами или тест-кейс. Если его не дали, попросить.

## 1. Проверить, что уже есть

- Найти в `tests/` тесты той же функции. Если сценарий уже покрыт, сказать об этом и остановиться.
- Посмотреть, какие приёмы используются рядом: фикстуры, генераторы данных, названия `describe`.

## 2. Прочитать код приложения

- Найти страницу в `app/public/` и эндпоинт в `app/server.js`, которые использует сценарий.
- Выписать точные доступные имена, подписи, сообщения и ограничения валидации (`LIMITS`). Ожидаемый результат берётся из кода или требования, а не угадывается.
- Если у элемента нет пригодного локатора, добавить на страницу `aria-label` или `data-testid` и упомянуть это в отчёте.

## 3. Написать тест

- Следовать `.claude/rules/playwright-scripting.md` и соглашениям по тестам в `CLAUDE.md`.
- Проект выбирать по предмету проверки: `tests/api` — контракт и валидация, `tests/ui` — пользовательские сценарии.
- Подготовку делать через API, если она не является предметом теста.
- Один пользовательский поток на тест, уникальные данные, проверки внутри элемента, которому принадлежат данные.

## 4. Проверить

1. Запустить только новый тест: `npx playwright test <файл> -g "<название>"`.
2. Если упал, найти причину по ошибке и trace (`npx playwright show-trace`), прежде чем что-то менять. Решить, кто неправ — тест или приложение; не ослаблять проверку, чтобы тест прошёл.
3. Запустить ещё раз с `--repeat-each=5`, чтобы поймать нестабильность.
4. Доказать, что тест умеет падать: ненадолго сломать ожидаемое значение или поведение приложения, убедиться в падении, вернуть.
5. Запустить `npm run typecheck`.

## 5. Отчёт

Показать дифф, вывод прогона, результат проверки на нестабильность и мутационную проверку. Перечислить, что проверить не удалось.
