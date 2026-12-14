<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-10b] The JWT signing key is hard-coded (`secret`)

| | |
| --- | --- |
| Class | A04:2025 · API2:2023 · CWE-321 |
| Severity | Critical: anyone who guesses the key issues tokens for any user |
| Enable | `BUGS=SEC-10b npm start` |
| Autotest | [tests/bugs/SEC-10b.spec.ts](../../tests/bugs/SEC-10b.spec.ts) |

## Steps

1. Take your token and replace `sub` in the claims with the victim's id.
2. Sign with HS256 and the key `secret` (any JWT library or jwt.io will do).
3. GET /api/me with this token.

## Expected result

401: the key comes from `JWT_SECRET` or is generated randomly at start-up (FR-21.2)

## Actual result (with the defect on)

200 and the victim's profile

## Recommendation

The key only from the environment or random; no default value in code

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-10b] Ключ подписи JWT зашит в код (`secret`)

| | |
| --- | --- |
| Реестр | A04:2025 · API2:2023 · CWE-321 |
| Серьёзность | Критическая: любой, кто угадал ключ, выпускает токены для любого пользователя |
| Включение | `BUGS=SEC-10b npm start` |
| Автотест | [tests/bugs/SEC-10b.spec.ts](../../tests/bugs/SEC-10b.spec.ts) |

## Шаги

1. Взять свой токен и заменить в claims `sub` на id жертвы.
2. Подписать HS256 ключом `secret` (подходит любая библиотека JWT или jwt.io).
3. GET /api/me с этим токеном.

## Ожидаемый результат

401: ключ берётся из `JWT_SECRET` или генерируется случайно при запуске (FR-21.2)

## Фактический результат (с включённым дефектом)

200 и профиль жертвы

## Рекомендация

Ключ только из окружения или случайный; без значения по умолчанию в коде
