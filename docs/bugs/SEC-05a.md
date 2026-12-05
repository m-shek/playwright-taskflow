<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-05a] Stored XSS in comments

| | |
| --- | --- |
| Class | A05:2025 · CWE-79 |
| Severity | High: the script runs for everyone who opens the task; token theft from localStorage |
| Enable | `BUGS=SEC-05a npm start` |
| Autotest | [tests/bugs/SEC-05a.spec.ts](../../tests/bugs/SEC-05a.spec.ts) |

> Since stage 6 the pages are protected by CSP (FR-22.4). With `SEC-05a` alone the markup gets into the page (this is what the detector catches), but the `onerror` handler is blocked. To see the script run, also enable SEC-16: `BUGS=SEC-05a,SEC-16 npm start`.

## Steps

1. Create a task and a comment: `<img src=x onerror=alert(document.domain)>`.
2. Open /task.html?id=<id>.

## Expected result

The comment is shown as text

## Actual result (with the defect on)

onerror runs (alert window)

## Recommendation

Build the DOM with textContent, not innerHTML (FR-15.2)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-05a] Хранимый XSS в комментариях

| | |
| --- | --- |
| Реестр | A05:2025 · CWE-79 |
| Серьёзность | Высокая: скрипт выполняется у каждого, кто открыл задачу; кража токена из localStorage |
| Включение | `BUGS=SEC-05a npm start` |
| Автотест | [tests/bugs/SEC-05a.spec.ts](../../tests/bugs/SEC-05a.spec.ts) |

> С этапа 6 страницы защищает CSP (FR-22.4). С одним `SEC-05a` разметка попадает в страницу (детектор ловит именно это), но обработчик `onerror` блокируется. Чтобы увидеть выполнение скрипта, включите и SEC-16: `BUGS=SEC-05a,SEC-16 npm start`.

## Шаги

1. Создать задачу и комментарий: `<img src=x onerror=alert(document.domain)>`.
2. Открыть /task.html?id=<id>.

## Ожидаемый результат

Комментарий показан как текст

## Фактический результат (с включённым дефектом)

Выполняется onerror (окно alert)

## Рекомендация

Строить DOM через textContent, не innerHTML (FR-15.2)
