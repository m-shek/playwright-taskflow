<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-10a] A JWT with `alg: none` is accepted without a signature

| | |
| --- | --- |
| Class | A04:2025 · API2:2023 · CWE-347 |
| Severity | Critical: anyone can sign in as any user knowing only their id |
| Enable | `BUGS=SEC-10a npm start` |
| Autotest | [tests/bugs/SEC-10a.spec.ts](../../tests/bugs/SEC-10a.spec.ts) |

## Steps

1. Sign in as yourself, take the token.
2. Decode the second part (claims), replace `sub` with the victim's id.
3. Replace the header with `{"alg":"none","typ":"JWT"}`, leave the signature empty: `header.claims.`
4. GET /api/me with this token.

## Expected result

401: the server accepts only HS256 with a valid signature (FR-21.3)

## Actual result (with the defect on)

200 and the victim's profile

## Recommendation

Fix the allowed algorithm (HS256) and do not read it from the token header

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-10a] JWT с `alg: none` принимается без подписи

| | |
| --- | --- |
| Реестр | A04:2025 · API2:2023 · CWE-347 |
| Серьёзность | Критическая: войти можно от имени любого пользователя, зная только его id |
| Включение | `BUGS=SEC-10a npm start` |
| Автотест | [tests/bugs/SEC-10a.spec.ts](../../tests/bugs/SEC-10a.spec.ts) |

## Шаги

1. Войти своим пользователем, взять токен.
2. Декодировать вторую часть (claims), заменить `sub` на id жертвы.
3. Заголовок заменить на `{"alg":"none","typ":"JWT"}`, подпись оставить пустой: `header.claims.`
4. GET /api/me с этим токеном.

## Ожидаемый результат

401: сервер принимает только HS256 с верной подписью (FR-21.3)

## Фактический результат (с включённым дефектом)

200 и профиль жертвы

## Рекомендация

Жёстко задать допустимый алгоритм (HS256) и не читать его из заголовка токена
