<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-10c] The password reset token is reusable and never expires

| | |
| --- | --- |
| Class | A07:2025 · API2:2023 · CWE-640 |
| Severity | High: a link from email, browser history or a proxy log gives access to the account forever |
| Enable | `BUGS=SEC-10c DEV_OUTBOX=1 npm start` (in PowerShell: `$env:BUGS='SEC-10c'; $env:DEV_OUTBOX='1'; npm start`) |
| Autotest | [tests/bugs/SEC-10c.spec.ts](../../tests/bugs/SEC-10c.spec.ts) |

## Steps

1. POST /api/password-reset {"email":"<yours>"}.
2. Take the link from GET /api/dev/outbox?to=<yours> (the token after `#token=`).
3. POST /api/password-reset/confirm {"token":"…","password":"First-new-pass-1"} — 204.
4. Repeat confirm with the same token and another password.

## Expected result

400: the token is single-use and lives 30 minutes (FR-19.2, FR-19.3)

## Actual result (with the defect on)

204, the password is changed again

## Recommendation

Mark the token as used in the same operation that changes the password; check the expiry

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-10c] Токен сброса пароля многоразовый и бессрочный

| | |
| --- | --- |
| Реестр | A07:2025 · API2:2023 · CWE-640 |
| Серьёзность | Высокая: ссылка из почты, истории браузера или журнала прокси навсегда даёт доступ к аккаунту |
| Включение | `BUGS=SEC-10c DEV_OUTBOX=1 npm start` (в PowerShell: `$env:BUGS='SEC-10c'; $env:DEV_OUTBOX='1'; npm start`) |
| Автотест | [tests/bugs/SEC-10c.spec.ts](../../tests/bugs/SEC-10c.spec.ts) |

## Шаги

1. POST /api/password-reset {"email":"<свой>"}.
2. Взять ссылку из GET /api/dev/outbox?to=<свой> (токен после `#token=`).
3. POST /api/password-reset/confirm {"token":"…","password":"First-new-pass-1"} — 204.
4. Повторить confirm с тем же токеном и другим паролем.

## Ожидаемый результат

400: токен одноразовый и живёт 30 минут (FR-19.2, FR-19.3)

## Фактический результат (с включённым дефектом)

204, пароль снова изменён

## Рекомендация

Помечать токен использованным в той же операции, что меняет пароль; проверять срок
