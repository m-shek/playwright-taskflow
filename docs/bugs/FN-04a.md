<a id="en"></a>
**English** · [Русский](#ru)

# [FN-04a] Completion percentage for zero tasks is NaN

| | |
| --- | --- |
| Class | Division by zero · CWE-369 |
| Severity | Low: a new user sees "null% complete", the API returns `percent: null` |
| Enable | `BUGS=FN-04a npm start` |
| Autotest | [tests/bugs/FN-04a.spec.ts](../../tests/bugs/FN-04a.spec.ts) |

## Steps

1. Sign up.
2. Open the task list or GET /api/stats.

## Expected result

"0 tasks · 0 done · 0 overdue · 0% complete", `percent: 0` (FR-17.3)

## Actual result (with the defect on)

`0 / 0 = NaN`, which becomes `null` in JSON and "null% complete" on the page

## Recommendation

A separate branch for zero tasks

---

<a id="ru"></a>
[English](#en) · **Русский**

# [FN-04a] Процент выполнения для нуля задач — NaN

| | |
| --- | --- |
| Класс | Деление на ноль · CWE-369 |
| Серьёзность | Низкая: новый пользователь видит «null% complete», в API приходит `percent: null` |
| Включение | `BUGS=FN-04a npm start` |
| Автотест | [tests/bugs/FN-04a.spec.ts](../../tests/bugs/FN-04a.spec.ts) |

## Шаги

1. Зарегистрироваться.
2. Открыть список задач или GET /api/stats.

## Ожидаемый результат

«0 tasks · 0 done · 0 overdue · 0% complete», `percent: 0` (FR-17.3)

## Фактический результат (с включённым дефектом)

`0 / 0 = NaN`, в JSON превращается в `null`, на странице «null% complete»

## Рекомендация

Отдельная ветка для нуля задач
