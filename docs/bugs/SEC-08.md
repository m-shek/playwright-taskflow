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
