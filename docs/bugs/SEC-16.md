<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-16] No CSP or X-Frame-Options, CORS reflects any Origin with credentials

| | |
| --- | --- |
| Class | A02:2025 · API8:2023 · CWE-942 · CWE-1021 |
| Severity | Medium: another site reads API responses from the victim's browser and can show the app in an invisible frame (clickjacking); without CSP any XSS runs at once |
| Enable | `BUGS=SEC-16 npm start` |
| Autotest | [tests/bugs/SEC-16.spec.ts](../../tests/bugs/SEC-16.spec.ts) |

## Steps

1. Open a page of another site (in the tests, the image stand on another port).
2. From its console: `fetch("http://127.0.0.1:3000/api/health", { credentials: "include" })`.
3. On the same page insert `<iframe src="http://127.0.0.1:3000/">`.

## Expected result

The browser blocks reading the response (no `Access-Control-Allow-Origin`), the frame is not shown (`X-Frame-Options: DENY`, `frame-ancestors 'none'`) (FR-22.4)

## Actual result (with the defect on)

The response is read: the server returned `Access-Control-Allow-Origin: <foreign origin>` and `Access-Control-Allow-Credentials: true`; the sign-in page is visible in the frame

## Recommendation

CORS only for our own origin and without credentials; `X-Frame-Options: DENY`; CSP with `frame-ancestors 'none'` and hashes of our own scripts

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-16] Нет CSP и X-Frame-Options, CORS отражает любой Origin с credentials

| | |
| --- | --- |
| Реестр | A02:2025 · API8:2023 · CWE-942 · CWE-1021 |
| Серьёзность | Средняя: чужой сайт читает ответы API из браузера жертвы и может показать приложение в невидимом фрейме (clickjacking); без CSP любая XSS сразу выполняется |
| Включение | `BUGS=SEC-16 npm start` |
| Автотест | [tests/bugs/SEC-16.spec.ts](../../tests/bugs/SEC-16.spec.ts) |

## Шаги

1. Открыть страницу другого сайта (в тестах — стенд картинок на другом порту).
2. Из её консоли: `fetch("http://127.0.0.1:3000/api/health", { credentials: "include" })`.
3. Там же вставить `<iframe src="http://127.0.0.1:3000/">`.

## Ожидаемый результат

Браузер блокирует чтение ответа (нет `Access-Control-Allow-Origin`), фрейм не показывается (`X-Frame-Options: DENY`, `frame-ancestors 'none'`) (FR-22.4)

## Фактический результат (с включённым дефектом)

Ответ прочитан: сервер вернул `Access-Control-Allow-Origin: <чужой origin>` и `Access-Control-Allow-Credentials: true`; страница входа видна во фрейме

## Рекомендация

CORS только для своего origin и без credentials; `X-Frame-Options: DENY`; CSP со `frame-ancestors 'none'` и хешами своих скриптов
