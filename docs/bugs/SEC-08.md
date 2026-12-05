<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-08] Attachments accept html and svg and open in the browser

| | |
| --- | --- |
| Class | A06:2025 · CWE-434 |
| Severity | High: a file with a script opened from the TaskFlow domain runs with the victim's session (stored XSS through an attachment) |
| Enable | `BUGS=SEC-08 npm start` |
| Autotest | [tests/bugs/SEC-08.spec.ts](../../tests/bugs/SEC-08.spec.ts) |

## Steps

1. Create a task.
2. POST /api/tasks/<id>/attachments, `X-Filename: invoice.html`, body `<script>…</script>`.
3. Download the attachment and look at the headers.

## Expected result

422 "Allowed file types: png, jpg, pdf, txt" (FR-16.1); any download has `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` (FR-16.3)

## Actual result (with the defect on)

201; on download `text/html`, `inline`, no `nosniff`

## Recommendation

An allow-list of types with content checks; always serve as attachment with nosniff and `Content-Security-Policy: sandbox`

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-08] Вложения принимают html и svg и открываются в браузере

| | |
| --- | --- |
| Реестр | A06:2025 · CWE-434 |
| Серьёзность | Высокая: файл со скриптом, открытый с домена TaskFlow, выполняется с сессией жертвы (хранимый XSS через вложение) |
| Включение | `BUGS=SEC-08 npm start` |
| Автотест | [tests/bugs/SEC-08.spec.ts](../../tests/bugs/SEC-08.spec.ts) |

## Шаги

1. Создать задачу.
2. POST /api/tasks/<id>/attachments, `X-Filename: invoice.html`, тело `<script>…</script>`.
3. Скачать вложение и посмотреть заголовки.

## Ожидаемый результат

422 «Allowed file types: png, jpg, pdf, txt» (FR-16.1); любое скачивание — `Content-Disposition: attachment` и `X-Content-Type-Options: nosniff` (FR-16.3)

## Фактический результат (с включённым дефектом)

201; при скачивании `text/html`, `inline`, без `nosniff`

## Рекомендация

Белый список типов с проверкой содержимого; всегда отдавать как attachment с nosniff и `Content-Security-Policy: sandbox`
