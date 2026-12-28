<a id="en"></a>
**English** · [Русский](#ru)

# [FN-33a] Due dates ignore the browser language

| | |
| --- | --- |
| Class | Locale ignored (i18n) |
| Severity | Low: dates read in a foreign order; 03/04 is ambiguous for most of the world |
| Enable | `BUGS=FN-33a npm start`, then open the app in a browser set to Russian |
| Autotest | [tests/bugs/FN-33a.spec.ts](../../tests/bugs/FN-33a.spec.ts) |

## Steps

1. Set the browser language to Russian (in Chrome: Settings → Languages).
2. Open /tasks.html with a task due 2000-12-31.

## Expected result

"Due 31 дек. 2000 г." — the medium format of the browser language (FR-17.8).

## Actual result (with the defect on)

"Due Dec 31, 2000" for every language.

## Recommendation

Pass navigator.language to Intl.DateTimeFormat instead of a fixed locale.

---

<a id="ru"></a>
[English](#en) · **Русский**

# [FN-33a] Сроки не следуют языку браузера

| | |
| --- | --- |
| Реестр | Игнорирование локали (i18n) |
| Серьёзность | Низкая: даты читаются в чужом порядке; 03/04 для большей части мира неоднозначно |
| Включение | `BUGS=FN-33a npm start`, затем открыть приложение в браузере с русским языком |
| Автотест | [tests/bugs/FN-33a.spec.ts](../../tests/bugs/FN-33a.spec.ts) |

## Шаги

1. Включить в браузере русский язык (в Chrome: Настройки → Языки).
2. Открыть /tasks.html с задачей со сроком 2000-12-31.

## Ожидаемый результат

«Due 31 дек. 2000 г.» — средний формат языка браузера (FR-17.8).

## Фактический результат (с включённым дефектом)

«Due Dec 31, 2000» для любого языка.

## Рекомендация

Передавать в Intl.DateTimeFormat navigator.language, а не постоянную локаль.
