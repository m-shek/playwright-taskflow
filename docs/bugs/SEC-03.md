<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-03] The admin area is open to anyone signed in

| | |
| --- | --- |
| Class | A01:2025 · API5:2023 · CWE-862 |
| Severity | Critical: list of all users and blocking accounts |
| Enable | `BUGS=SEC-03 npm start` |
| Autotest | [tests/bugs/SEC-03.spec.ts](../../tests/bugs/SEC-03.spec.ts) |

## Steps

1. Sign in as an ordinary user.
2. GET /api/admin/users
3. POST /api/admin/users/:id/block for another user's id.

## Expected result

403 for both requests

## Actual result (with the defect on)

200 and 204: only sign-in is checked, not the role

## Recommendation

Check the admin role for all of /api/admin/* (FR-12.2)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-03] Админка доступна любому вошедшему

| | |
| --- | --- |
| Реестр | A01:2025 · API5:2023 · CWE-862 |
| Серьёзность | Критическая: список всех пользователей и блокировка аккаунтов |
| Включение | `BUGS=SEC-03 npm start` |
| Автотест | [tests/bugs/SEC-03.spec.ts](../../tests/bugs/SEC-03.spec.ts) |

## Шаги

1. Войти обычным пользователем.
2. GET /api/admin/users
3. POST /api/admin/users/:id/block для чужого id.

## Ожидаемый результат

403 на оба запроса

## Фактический результат (с включённым дефектом)

200 и 204: проверяется только вход, не роль

## Рекомендация

Проверка роли admin для всего /api/admin/* (FR-12.2)
