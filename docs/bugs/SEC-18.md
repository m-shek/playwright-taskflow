<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-18] A tag full of spaces blocks the server (ReDoS)

| | |
| --- | --- |
| Class | A06:2025 · API4:2023 · CWE-1333 · public case: Stack Overflow outage of 20 July 2016 (a post with about 20 000 spaces met the trim pattern `\s+$`) |
| Severity | High: one request of under 100 KB holds the single-threaded server for about a second; a few in a row stop it for every user |
| Enable | `BUGS=SEC-18 npm start` |
| Autotest | [tests/bugs/SEC-18.spec.ts](../../tests/bugs/SEC-18.spec.ts) |

## Steps

1. Sign in and send POST /api/tasks with `{"title": "Spaces", "tags": ["a<60 000 spaces>a"]}`.
2. Measure the response time; at the same moment send GET /api/health from another client.

## Expected result

422 on the field `tags` (FR-3.3: at most 20 characters) within milliseconds; the second request is not delayed (NFR-6).

## Actual result (with the defect on)

The same 422, but after about a second; GET /api/health waits for it. The time grows with the square of the run of spaces.

## Recommendation

Trim with `String.prototype.trim()` instead of `/^\s+|\s+$/`, and check the length of the raw value before any regular expression runs on it.

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-18] Тег из пробелов блокирует сервер (ReDoS)

| | |
| --- | --- |
| Реестр | A06:2025 · API4:2023 · CWE-1333 · публичный случай: сбой Stack Overflow 20 июля 2016 года (пост примерно с 20 000 пробелов попал под шаблон обрезки `\s+$`) |
| Серьёзность | Высокая: один запрос меньше 100 КБ занимает однопоточный сервер примерно на секунду; несколько подряд останавливают его для всех пользователей |
| Включение | `BUGS=SEC-18 npm start` |
| Автотест | [tests/bugs/SEC-18.spec.ts](../../tests/bugs/SEC-18.spec.ts) |

## Шаги

1. Войти и отправить POST /api/tasks с `{"title": "Spaces", "tags": ["a<60 000 пробелов>a"]}`.
2. Замерить время ответа; в тот же момент отправить GET /api/health с другого клиента.

## Ожидаемый результат

422 по полю `tags` (FR-3.3: не длиннее 20 символов) за миллисекунды; второй запрос не задерживается (NFR-6).

## Фактический результат (с включённым дефектом)

Тот же 422, но примерно через секунду; GET /api/health ждёт его. Время растёт как квадрат длины серии пробелов.

## Рекомендация

Обрезать пробелы через `String.prototype.trim()` вместо `/^\s+|\s+$/` и проверять длину исходного значения до того, как к нему применяется регулярное выражение.
