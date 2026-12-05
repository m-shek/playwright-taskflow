<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-12] CSV injection on export

| | |
| --- | --- |
| Class | A05:2025 · CWE-1236 |
| Severity | Medium: a formula runs in Excel for whoever opens the file |
| Enable | `BUGS=SEC-12 npm start` |
| Autotest | [tests/bugs/SEC-12.spec.ts](../../tests/bugs/SEC-12.spec.ts) |

## Steps

1. Create a task `=HYPERLINK("http://evil.example","Open report")`.
2. GET /api/tasks/export.csv, open in Excel.

## Expected result

The cell starts with ' and is shown as text

## Actual result (with the defect on)

The cell becomes a live link

## Recommendation

Escape values starting with = + - @ (FR-20.2)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-12] CSV-инъекция при экспорте

| | |
| --- | --- |
| Реестр | A05:2025 · CWE-1236 |
| Серьёзность | Средняя: формула выполняется в Excel у того, кто открыл файл |
| Включение | `BUGS=SEC-12 npm start` |
| Автотест | [tests/bugs/SEC-12.spec.ts](../../tests/bugs/SEC-12.spec.ts) |

## Шаги

1. Создать задачу `=HYPERLINK("http://evil.example","Open report")`.
2. GET /api/tasks/export.csv, открыть в Excel.

## Ожидаемый результат

Ячейка начинается с ' и показана как текст

## Фактический результат (с включённым дефектом)

Ячейка превращается в активную ссылку

## Рекомендация

Экранировать значения, начинающиеся с = + - @ (FR-20.2)
