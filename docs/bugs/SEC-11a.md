<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-11a] No limit on failed sign-in attempts

| | |
| --- | --- |
| Class | A07:2025 · API4:2023 · CWE-307 |
| Severity | High: the password can be guessed without limit |
| Enable | `BUGS=SEC-11a npm start` |
| Autotest | [tests/bugs/SEC-11a.spec.ts](../../tests/bugs/SEC-11a.spec.ts) |

## Steps

1. Six POST /api/login requests in a row with the right email and a wrong password.

## Expected result

Attempts 1–5 — 401, the sixth — 429 with `Retry-After`; a 15-minute lock for the email + IP pair (FR-21.1)

## Actual result (with the defect on)

All six — 401, guessing can go on

## Recommendation

A failure counter per email + IP pair; check the lock before checking the password

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-11a] Нет ограничения неудачных попыток входа

| | |
| --- | --- |
| Реестр | A07:2025 · API4:2023 · CWE-307 |
| Серьёзность | Высокая: пароль можно подбирать без ограничений |
| Включение | `BUGS=SEC-11a npm start` |
| Автотест | [tests/bugs/SEC-11a.spec.ts](../../tests/bugs/SEC-11a.spec.ts) |

## Шаги

1. Шесть раз подряд POST /api/login с верным email и неверным паролем.

## Ожидаемый результат

Попытки 1–5 — 401, шестая — 429 с `Retry-After`; блокировка 15 минут для пары email + IP (FR-21.1)

## Фактический результат (с включённым дефектом)

Все шесть — 401, подбор можно продолжать

## Рекомендация

Счётчик неудач на пару email + IP; проверять блокировку до проверки пароля
