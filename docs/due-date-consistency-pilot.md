# Due-date consistency pilot / Пилот согласованности срока

## What the pilot checks

The due-date API tests cover setting and clearing `due`; the FN-20 detector checks that the Overdue mark changes immediately. Neither checked the complete owner flow through the form, an independent API read and a page reload for both setting and clearing a date.

The new test in [planning.spec.ts](../tests/ui/planning.spec.ts), `due date changes and clearing survive API reads and page reloads`, closes that specific gap. It covers FR-17.1 and the owner's part of FR-17.5; it does not claim to add editor-role coverage or database restart persistence.

| Step | Independent expected result |
| --- | --- |
| Create a task through the API | Isolated account; known title, tags, priority and past date |
| Open its link and save a future date through the UI | Exact date in the UI; GET by task ID confirms it; unrelated fields unchanged |
| Reload the task page | Stored date remains in the input and the displayed date |
| Clear the date through the UI | UI says `No due date`; GET returns `due: null`; unrelated fields unchanged |
| Reload, then return to the list | Empty input, no due date, and no Overdue mark on this task |

The API assertion reads the task again rather than trusting the PATCH response. The test uses a fresh account, unique data, semantic locators and no fixed sleeps. It is independent of other tests and list-wide counts.

## Sensitivity check — 26 December 2026

Two temporary mutations of the task-page save handler were tested separately, with retries disabled:

| Mutation | Why the UI alone could pass | Observed failure |
| --- | --- | --- |
| Return a plausible updated task without making the save request | The future date appears successfully | Independent GET still returns `2000-01-01`, not `2099-12-31` |
| Save ordinary dates normally, but fake clearing locally | The UI displays `No due date` | Independent GET still returns `2099-12-31`, not `null` |

Both mutations were caught at the corresponding `toMatchObject` assertion on the independently read task. Each run had exactly one unexpected failure, in this pilot test; setup passed. The original task page was restored byte for byte after each mutation. The application source is unchanged in the final diff.

Validation on Windows, 26 December 2026 (author self-check):

- `npm run typecheck` — passed.
- Targeted pilot with trace and retries disabled — passed (one pilot plus setup).
- Full regular suite, `--workers=2 --retries=0 --fail-on-flaky-tests` — 546 passed in 1.1 minutes.
- `npm run traceability:check` — 101 requirements, 546 tests; passed.
- Two temporary mutations — both caught by the intended independent API assertions.

The coverage-instrumented run, hunt mode, Firefox/WebKit and an independent review were not part of this pilot.

These are controlled defects to validate the test, not newly discovered application bugs. Two caught mutations demonstrate sensitivity to these two faults, not comprehensive fault detection. JSON reports and traces are retained locally; they are not part of this repository.

Run the pilot:

```sh
npx playwright test tests/ui/planning.spec.ts --project=ui --grep "due date changes and clearing" --workers=1 --retries=0 --trace=on
```

Use a dedicated `PORT` and `STAND_PORT` when another local stand might be running. The pilot used separate ports. Do not run simultaneous suites against the same artifact directory.

## По-русски

Пробел был не в отсутствии тестов API или отметки «просрочено», а в связке: форма → независимое чтение API → перезагрузка. Один новый тест проверяет изменение срока и его очистку, сохранение остальных полей и итоговую строку списка. Требования: FR-17.1 и часть FR-17.5 для владельца; права редактора и сохранение после перезапуска сервера этим пилотом не проверяются.

Проверка чувствительности: форма дважды получала временно сломанную реализацию — сначала имитировала запись нового срока, затем отдельно имитировала очистку. В обоих случаях интерфейс показывал успех, но тест упал на сравнении сохранённых данных API. Обе мутации пойманы; исходник страницы восстановлен побайтно. Это подтверждение полезности теста на двух контролируемых ошибках, не находка двух реальных дефектов.
