<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-07a] The avatar is downloaded from internal addresses (SSRF)

| | |
| --- | --- |
| Class | A01:2025 · API7:2023 · CWE-918 |
| Severity | Critical: the server becomes a proxy into the internal network; in the cloud, access to metadata and keys (`169.254.169.254`) |
| Enable | `BUGS=SEC-07a npm start` |
| Autotest | [tests/bugs/SEC-07a.spec.ts](../../tests/bugs/SEC-07a.spec.ts) |

## Steps

1. Sign in, take the token.
2. PUT /api/me/avatar {"url":"http://localhost:3200/probe/test.png"} — a local stand service that counts requests.
3. GET http://127.0.0.1:3200/probes/test — number of requests.

## Expected result

422 "Avatar URL must point to a public address", 0 requests: the address is checked before connecting (FR-13.3)

## Actual result (with the defect on)

200, the avatar is saved, the service got a request from the TaskFlow server

## Recommendation

Allow only public addresses: check every address the name resolves to and connect to exactly the checked one (protection from DNS rebinding); do not follow redirects

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-07a] Аватар скачивается с внутренних адресов (SSRF)

| | |
| --- | --- |
| Реестр | A01:2025 · API7:2023 · CWE-918 |
| Серьёзность | Критическая: сервер становится прокси во внутреннюю сеть; в облаке — доступ к метаданным и ключам (`169.254.169.254`) |
| Включение | `BUGS=SEC-07a npm start` |
| Автотест | [tests/bugs/SEC-07a.spec.ts](../../tests/bugs/SEC-07a.spec.ts) |

## Шаги

1. Войти, взять токен.
2. PUT /api/me/avatar {"url":"http://localhost:3200/probe/test.png"} — локальный сервис стенда, который считает обращения.
3. GET http://127.0.0.1:3200/probes/test — число обращений.

## Ожидаемый результат

422 «Avatar URL must point to a public address», обращений 0: адрес проверяется до подключения (FR-13.3)

## Фактический результат (с включённым дефектом)

200, аватар сохранён, сервис получил запрос от сервера TaskFlow

## Рекомендация

Разрешать только публичные адреса: проверять каждый адрес, в который разрешается имя, и подключаться именно к проверенному (защита от DNS rebinding); не следовать редиректам
