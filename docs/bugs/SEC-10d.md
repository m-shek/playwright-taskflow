<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-10d] Changing the password does not end other sessions

| | |
| --- | --- |
| Class | A07:2025 · API2:2023 · CWE-613 |
| Severity | High: a stolen token keeps working after the owner changed the password |
| Enable | `BUGS=SEC-10d npm start` |
| Autotest | [tests/bugs/SEC-10d.spec.ts](../../tests/bugs/SEC-10d.spec.ts) |

## Steps

1. Sign in twice (two tokens: A and B).
2. POST /api/me/password with token A {"currentPassword":"…","newPassword":"Brand-new-pass-1"}.
3. GET /api/me with token B.

## Expected result

401: every session except the one that changed the password is ended (FR-13.2)

## Actual result (with the defect on)

200

## Recommendation

Delete the user's other session rows when the password changes

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-10d] Смена пароля не завершает другие сессии

| | |
| --- | --- |
| Реестр | A07:2025 · API2:2023 · CWE-613 |
| Серьёзность | Высокая: украденный токен продолжает работать после того, как владелец сменил пароль |
| Включение | `BUGS=SEC-10d npm start` |
| Автотест | [tests/bugs/SEC-10d.spec.ts](../../tests/bugs/SEC-10d.spec.ts) |

## Шаги

1. Войти дважды (два токена: A и B).
2. POST /api/me/password с токеном A {"currentPassword":"…","newPassword":"Brand-new-pass-1"}.
3. GET /api/me с токеном B.

## Ожидаемый результат

401: все сессии, кроме той, что меняла пароль, завершены (FR-13.2)

## Фактический результат (с включённым дефектом)

200

## Рекомендация

Удалять остальные строки сессий пользователя при смене пароля
