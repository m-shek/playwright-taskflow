<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-14b] The security log stores the sign-in request body with the password

| | |
| --- | --- |
| Class | A09:2025 · CWE-532 |
| Severity | High: everyone who reads the log (administrator, log collector, backup) gets users' passwords in clear text |
| Enable | `BUGS=SEC-14b npm start` |
| Autotest | [tests/bugs/SEC-14b.spec.ts](../../tests/bugs/SEC-14b.spec.ts) |

## Steps

1. Sign in: `POST /api/login`.
2. Admin: `GET /api/admin/audit?userId=<id>`.

## Expected result

A `login_succeeded` event without password or token (FR-22.2)

## Actual result (with the defect on)

`details.request` contains `{"email": …, "password": …}`

## Recommendation

Pass only known safe fields to the log, never the whole request body

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-14b] В журнал безопасности пишется тело запроса входа вместе с паролем

| | |
| --- | --- |
| Реестр | A09:2025 · CWE-532 |
| Серьёзность | Высокая: каждый, кто читает журнал (администратор, система сбора логов, резервная копия), получает пароли пользователей в открытом виде |
| Включение | `BUGS=SEC-14b npm start` |
| Автотест | [tests/bugs/SEC-14b.spec.ts](../../tests/bugs/SEC-14b.spec.ts) |

## Шаги

1. Войти: `POST /api/login`.
2. Администратор: `GET /api/admin/audit?userId=<id>`.

## Ожидаемый результат

Событие `login_succeeded` без пароля и токена (FR-22.2)

## Фактический результат (с включённым дефектом)

`details.request` содержит `{"email": …, "password": …}`

## Рекомендация

Передавать в журнал только известные безопасные поля, никогда не тело запроса целиком
