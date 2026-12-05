<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-14a] Failed sign-ins are not written to the security log

| | |
| --- | --- |
| Class | A09:2025 · CWE-778 |
| Severity | Medium: password guessing leaves no trace, the administrator learns about it only after a break-in |
| Enable | `BUGS=SEC-14a npm start` |
| Autotest | [tests/bugs/SEC-14a.spec.ts](../../tests/bugs/SEC-14a.spec.ts) |

## Steps

1. Register a user.
2. Sign in with a wrong password: `POST /api/login`.
3. Admin: `GET /api/admin/audit?type=login_failed&email=<email>`.

## Expected result

One `login_failed` event with `userId`, the client address and `details.reason: "wrong_password"` (FR-22.1)

## Actual result (with the defect on)

The list is empty

## Recommendation

Write an event on every refused sign-in: wrong password, unknown email, blocked account

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-14a] Неудачные входы не попадают в журнал безопасности

| | |
| --- | --- |
| Реестр | A09:2025 · CWE-778 |
| Серьёзность | Средняя: подбор пароля не оставляет следов, администратор узнаёт о нём только после взлома |
| Включение | `BUGS=SEC-14a npm start` |
| Автотест | [tests/bugs/SEC-14a.spec.ts](../../tests/bugs/SEC-14a.spec.ts) |

## Шаги

1. Зарегистрировать пользователя.
2. Войти с неверным паролем: `POST /api/login`.
3. Администратор: `GET /api/admin/audit?type=login_failed&email=<email>`.

## Ожидаемый результат

Одно событие `login_failed` с `userId`, адресом клиента и `details.reason: "wrong_password"` (FR-22.1)

## Фактический результат (с включённым дефектом)

Список пуст

## Рекомендация

Писать событие при каждом отказе во входе: неверный пароль, неизвестный email, заблокированный аккаунт
