<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-15] Error 500 returns the stack trace and SQL

| | |
| --- | --- |
| Class | A10:2025 · API8:2023 · CWE-209 |
| Severity | Medium: the attacker learns the database structure, file paths and component versions, which speeds up the search for other vulnerabilities |
| Enable | `BUGS=SEC-15 npm start` |
| Autotest | [tests/bugs/SEC-15.spec.ts](../../tests/bugs/SEC-15.spec.ts) |

## Steps

1. Start the server with `DEV_FAULTS=1` (route `/api/dev/fail` causes a database error on a missing table).
2. `GET /api/dev/fail`.

## Expected result

500 and `{"error": {"message": "Internal server error", "id": "<uuid>"}}`; details only in the server log under the same id (FR-22.3)

## Actual result (with the defect on)

The response has `message: "no such table: missing_table"`, `stack` with paths to `server.js` and `query` with the SQL text

## Recommendation

A generic message and an error id for the client; stack and SQL only in the server log

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-15] Ошибка 500 возвращает стек вызовов и SQL

| | |
| --- | --- |
| Реестр | A10:2025 · API8:2023 · CWE-209 |
| Серьёзность | Средняя: злоумышленник узнаёт структуру базы, пути к файлам и версии компонентов, это ускоряет поиск других уязвимостей |
| Включение | `BUGS=SEC-15 npm start` |
| Автотест | [tests/bugs/SEC-15.spec.ts](../../tests/bugs/SEC-15.spec.ts) |

## Шаги

1. Запустить сервер с `DEV_FAULTS=1` (маршрут `/api/dev/fail` вызывает ошибку базы на несуществующей таблице).
2. `GET /api/dev/fail`.

## Ожидаемый результат

500 и `{"error": {"message": "Internal server error", "id": "<uuid>"}}`; подробности только в журнале сервера под тем же id (FR-22.3)

## Фактический результат (с включённым дефектом)

В ответе `message: "no such table: missing_table"`, `stack` с путями к `server.js` и `query` с текстом SQL

## Рекомендация

Клиенту — общее сообщение и id ошибки, стек и SQL — только в журнал сервера
