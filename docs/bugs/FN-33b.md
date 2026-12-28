<a id="en"></a>
**English** · [Русский](#ru)

# [FN-33b] Due dates are a day early west of UTC

| | |
| --- | --- |
| Class | Time zone shift: a calendar date treated as an instant |
| Severity | High: every deadline is shown a day early to users in the Americas |
| Enable | `BUGS=FN-33b npm start` |
| Autotest | [tests/bugs/FN-33b.spec.ts](../../tests/bugs/FN-33b.spec.ts) |

## Steps

1. Set the computer time zone to New York (UTC−5).
2. Open /tasks.html with a task due 2000-12-31.

## Expected result

"Due Dec 31, 2000" in every time zone (FR-17.8).

## Actual result (with the defect on)

"Due Dec 30, 2000": new Date("2000-12-31") is UTC midnight, which is still 30 December in New York.

## Recommendation

Format a date without time at UTC midnight with timeZone: "UTC", or split the string yourself; never pass it to new Date and format locally.

---

<a id="ru"></a>
[English](#en) · **Русский**

# [FN-33b] Западнее UTC сроки показываются на день раньше

| | |
| --- | --- |
| Реестр | Сдвиг часового пояса: календарная дата как момент времени |
| Серьёзность | Высокая: пользователи в Америке видят каждый срок на день раньше |
| Включение | `BUGS=FN-33b npm start` |
| Автотест | [tests/bugs/FN-33b.spec.ts](../../tests/bugs/FN-33b.spec.ts) |

## Шаги

1. Задать на компьютере часовой пояс Нью-Йорка (UTC−5).
2. Открыть /tasks.html с задачей со сроком 2000-12-31.

## Ожидаемый результат

«Due Dec 31, 2000» в любом часовом поясе (FR-17.8).

## Фактический результат (с включённым дефектом)

«Due Dec 30, 2000»: new Date("2000-12-31") — это полночь UTC, а в Нью-Йорке ещё 30 декабря.

## Рекомендация

Форматировать дату без времени в полночь UTC с timeZone: "UTC" или разбирать строку самому; не передавать её в new Date с местным форматированием.
