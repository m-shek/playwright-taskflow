<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-23] A shared task reveals the owner's email

| | |
| --- | --- |
| Class | A01:2025 · API3:2023 · CWE-200 |
| Severity | Medium: anyone the owner shares a task with learns the owner's email, which the app otherwise never shows |
| Enable | `BUGS=SEC-23 npm start` |
| Autotest | [tests/bugs/SEC-23.spec.ts](../../tests/bugs/SEC-23.spec.ts) |

## Steps

1. User A shares a task with user B as viewer.
2. User B calls `GET /api/shared-tasks`.

## Expected result

The owner is `{ "username": "…" }` only (FR-14.5).

## Actual result (with the defect on)

The owner object also carries `email`.

## Recommendation

Describe other users through an explicit list of public fields instead of copying database columns.

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-23] Общая задача раскрывает email владельца

| | |
| --- | --- |
| Реестр | A01:2025 · API3:2023 · CWE-200 |
| Серьёзность | Средняя: любой, с кем владелец поделился задачей, узнаёт его email, который приложение больше нигде не показывает |
| Включение | `BUGS=SEC-23 npm start` |
| Автотест | [tests/bugs/SEC-23.spec.ts](../../tests/bugs/SEC-23.spec.ts) |

## Шаги

1. Пользователь A делится задачей с пользователем B как читателем.
2. Пользователь B вызывает `GET /api/shared-tasks`.

## Ожидаемый результат

Владелец описан только как `{ "username": "…" }` (FR-14.5).

## Фактический результат (с включённым дефектом)

В объекте владельца есть ещё `email`.

## Рекомендация

Описывать других пользователей явным списком публичных полей, а не копировать столбцы базы.
