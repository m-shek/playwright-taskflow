<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-01] SQL injection in task search

| | |
| --- | --- |
| Class | A05:2025 · CWE-89 |
| Severity | Critical: reading every user's tasks |
| Enable | `BUGS=SEC-01 npm start` |
| Autotest | [tests/bugs/SEC-01.spec.ts](../../tests/bugs/SEC-01.spec.ts) |

## Steps

1. Sign in as user B (no tasks).
2. GET /api/tasks?q=%27)%20%3E%200)%20OR%201%3D1%20--  (q = `') > 0) OR 1=1 --`)

## Expected result

An empty list: the search string is plain text

## Actual result (with the defect on)

The list contains every user's tasks

## Recommendation

Parameterized query (FR-10.3)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-01] SQL-инъекция в поиске задач

| | |
| --- | --- |
| Реестр | A05:2025 · CWE-89 |
| Серьёзность | Критическая: чтение задач всех пользователей |
| Включение | `BUGS=SEC-01 npm start` |
| Автотест | [tests/bugs/SEC-01.spec.ts](../../tests/bugs/SEC-01.spec.ts) |

## Шаги

1. Войти как пользователь B (без задач).
2. GET /api/tasks?q=%27)%20%3E%200)%20OR%201%3D1%20--  (q = `') > 0) OR 1=1 --`)

## Ожидаемый результат

Пустой список: строка поиска — обычный текст

## Фактический результат (с включённым дефектом)

Список содержит задачи всех пользователей

## Рекомендация

Параметризованный запрос (FR-10.3)
