<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-07b] The avatar type is taken from the remote server's header

| | |
| --- | --- |
| Class | A08:2025 · API10:2023 · CWE-345 |
| Severity | Medium: arbitrary content (HTML, script) is saved as a picture and then served by TaskFlow |
| Enable | `BUGS=SEC-07b npm start` |
| Autotest | [tests/bugs/SEC-07b.spec.ts](../../tests/bugs/SEC-07b.spec.ts) |

## Steps

1. PUT /api/me/avatar {"url":"http://127.0.0.1:3200/fake.png"} — the stand returns HTML with `Content-Type: image/png`.
2. GET /api/me — the `avatar` field.

## Expected result

422 "Avatar must be a PNG or JPEG image": the type is detected from the first bytes of the file

## Actual result (with the defect on)

200, HTML saved as the avatar

## Recommendation

Detect the type by signature (PNG `89 50 4E 47`, JPEG `FF D8 FF`), ignore the remote server's header

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-07b] Тип аватара берётся из заголовка удалённого сервера

| | |
| --- | --- |
| Реестр | A08:2025 · API10:2023 · CWE-345 |
| Серьёзность | Средняя: под видом картинки сохраняется произвольное содержимое (HTML, скрипт), которое потом раздаёт TaskFlow |
| Включение | `BUGS=SEC-07b npm start` |
| Автотест | [tests/bugs/SEC-07b.spec.ts](../../tests/bugs/SEC-07b.spec.ts) |

## Шаги

1. PUT /api/me/avatar {"url":"http://127.0.0.1:3200/fake.png"} — стенд отдаёт HTML с `Content-Type: image/png`.
2. GET /api/me — поле `avatar`.

## Ожидаемый результат

422 «Avatar must be a PNG or JPEG image»: тип определяется по первым байтам файла

## Фактический результат (с включённым дефектом)

200, HTML сохранён как аватар

## Рекомендация

Определять тип по сигнатуре (PNG `89 50 4E 47`, JPEG `FF D8 FF`), заголовок удалённого сервера не учитывать
