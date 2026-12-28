<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-22] Password reset poisoning through the Host header

| | |
| --- | --- |
| Class | A07:2025 · API2:2023 · CWE-640 |
| Severity | High: an attacker who knows the victim's email receives the victim's reset token as soon as the link is clicked |
| Enable | `BUGS=SEC-22 npm start` (with DEV_OUTBOX=1 to read the e-mail) |
| Autotest | [tests/bugs/SEC-22.spec.ts](../../tests/bugs/SEC-22.spec.ts) |

## Steps

1. `curl -X POST http://127.0.0.1:3000/api/password-reset -H "Host: evil.example" -H "Content-Type: application/json" -d '{"email":"victim@example.test"}'`
2. Open `/api/dev/outbox?to=victim@example.test`.

## Expected result

The link starts with APP_URL, whatever headers the request had (FR-19.5).

## Actual result (with the defect on)

The link is `http://evil.example/reset.html#token=…`: the victim's click hands the token to the attacker's site.

## Recommendation

Build links in e-mails from a configured address only; never from Host, X-Forwarded-Host or Origin.

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-22] Подмена ссылки сброса пароля через заголовок Host

| | |
| --- | --- |
| Реестр | A07:2025 · API2:2023 · CWE-640 |
| Серьёзность | Высокая: злоумышленник, знающий email жертвы, получает её токен сброса, как только она нажмёт ссылку |
| Включение | `BUGS=SEC-22 npm start` (с DEV_OUTBOX=1, чтобы прочитать письмо) |
| Автотест | [tests/bugs/SEC-22.spec.ts](../../tests/bugs/SEC-22.spec.ts) |

## Шаги

1. `curl -X POST http://127.0.0.1:3000/api/password-reset -H "Host: evil.example" -H "Content-Type: application/json" -d '{"email":"victim@example.test"}'`
2. Открыть `/api/dev/outbox?to=victim@example.test`.

## Ожидаемый результат

Ссылка начинается с APP_URL при любых заголовках запроса (FR-19.5).

## Фактический результат (с включённым дефектом)

Ссылка — `http://evil.example/reset.html#token=…`: переход жертвы отдаёт токен сайту злоумышленника.

## Рекомендация

Строить ссылки в письмах только из настроенного адреса, никогда из Host, X-Forwarded-Host или Origin.
