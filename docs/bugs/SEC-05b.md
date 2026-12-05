<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-05b] Reflected XSS through the search string

| | |
| --- | --- |
| Class | A05:2025 · CWE-79 |
| Severity | High: a trap link runs a script in the victim's session |
| Enable | `BUGS=SEC-05b npm start` |
| Autotest | [tests/bugs/SEC-05b.spec.ts](../../tests/bugs/SEC-05b.spec.ts) |

> Since stage 6 the pages are protected by CSP (FR-22.4). With `SEC-05b` alone the markup gets into the page (this is what the detector catches), but the `onerror` handler is blocked. To see the script run, also enable SEC-16: `BUGS=SEC-05b,SEC-16 npm start`.

## Steps

1. Sign in.
2. Open http://127.0.0.1:3000/tasks.html?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E

## Expected result

"Results for “<img…>”" as text

## Actual result (with the defect on)

onerror runs

## Recommendation

Output the search text with textContent (FR-11.4)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-05b] Отражённый XSS через строку поиска

| | |
| --- | --- |
| Реестр | A05:2025 · CWE-79 |
| Серьёзность | Высокая: ссылка-ловушка выполняет скрипт в сессии жертвы |
| Включение | `BUGS=SEC-05b npm start` |
| Автотест | [tests/bugs/SEC-05b.spec.ts](../../tests/bugs/SEC-05b.spec.ts) |

> С этапа 6 страницы защищает CSP (FR-22.4). С одним `SEC-05b` разметка попадает в страницу (детектор ловит именно это), но обработчик `onerror` блокируется. Чтобы увидеть выполнение скрипта, включите и SEC-16: `BUGS=SEC-05b,SEC-16 npm start`.

## Шаги

1. Войти.
2. Открыть http://127.0.0.1:3000/tasks.html?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E

## Ожидаемый результат

«Results for “<img…>”» как текст

## Фактический результат (с включённым дефектом)

Выполняется onerror

## Рекомендация

Выводить текст поиска через textContent (FR-11.4)
