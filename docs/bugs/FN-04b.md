<a id="en"></a>
**English** · [Русский](#ru)

# [FN-04b] Completion percentage is rounded down

| | |
| --- | --- |
| Class | Rounding · CWE-682 |
| Severity | Low: 2 of 3 is shown as 66%, 1 of 8 as 12% |
| Enable | `BUGS=FN-04b npm start` |
| Autotest | [tests/bugs/FN-04b.spec.ts](../../tests/bugs/FN-04b.spec.ts) |

## Steps

1. Create 3 tasks, mark 2 as done.
2. GET /api/stats.

## Expected result

`percent: 67` — rounded to the nearest integer (FR-17.3)

## Actual result (with the defect on)

`percent: 66`

## Recommendation

`Math.round` instead of `Math.floor`

---

<a id="ru"></a>
[English](#en) · **Русский**

# [FN-04b] Процент выполнения округляется вниз

| | |
| --- | --- |
| Класс | Округление · CWE-682 |
| Серьёзность | Низкая: 2 из 3 показывается как 66%, 1 из 8 как 12% |
| Включение | `BUGS=FN-04b npm start` |
| Автотест | [tests/bugs/FN-04b.spec.ts](../../tests/bugs/FN-04b.spec.ts) |

## Шаги

1. Создать 3 задачи, 2 отметить выполненными.
2. GET /api/stats.

## Ожидаемый результат

`percent: 67` — округление до ближайшего целого (FR-17.3)

## Фактический результат (с включённым дефектом)

`percent: 66`

## Рекомендация

`Math.round` вместо `Math.floor`
