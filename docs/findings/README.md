**English** · [Русский](#ru)

# Real findings

Defects found in TaskFlow while probing bug classes from a "top 100 task-tracker bugs" list (Gemini). Unlike the [planted defects](../bug-catalog.md), they were not put there on purpose.

For each finding a test was written first, then it was confirmed to fail on the original version, and only then the fix was made.

| ID | Finding | Class | Severity |
| --- | --- | --- | --- |
| [R-01](R-01.md) | Invisible text is accepted as non-empty | Input validation, Unicode | Medium |
| [R-02](R-02.md) | Length limits count UTF-16 code units, not visible characters | Boundary values, Unicode | Low |
| [R-03](R-03.md) | A long word without spaces breaks the list layout | Layout, boundary data | Low |
| [R-04](R-04.md) | The "done" checkbox is smaller than the minimum target size | Accessibility (WCAG 2.2, criterion 2.5.8) | Low |
| [R-05](R-05.md) | The filter resets after returning from a task page | UI state, navigation | Low |
| [R-06](R-06.md) | A task link is lost at sign-in | Navigation, sign-in flow | Low |
| [R-07](R-07.md) | A task is deleted without confirmation | Error prevention | Medium |
| [R-09](R-09.md) | A form is submitted before the page script is ready | Start-up race, data leaking into the URL | Medium |
| [R-10](R-10.md) | A change goes through after access is revoked (TOCTOU) | CWE-367, A01:2025 | High |
| [R-11](R-11.md) | Old failed logins re-locked the account at the 15-minute boundary | Time boundary value | Low |
| [R-12](R-12.md) | A JWT with `exp: 1e309` was treated as never expiring | Number overflow in JSON | Low |
| [R-08](R-08.md) | UI limits do not match the server | Client and server consistency | Low |
| [R-13](R-13.md) | Early input leaves stale counters (already addressed by current draft restoration) | Start-up race | Low |
| [R-14](R-14.md) | CRLF/CR script hashes disagree with the browser | CSP, newline normalization | High for an affected checkout |

**Run before the fixes:** 25 of 28 tests failed. Three passed: the "Zalgo" text guard (the old limit still caught it then), keeping ZWJ inside visible text, and `next=javascript:`. Four more `next=` tests passed before the fix by definition: sign-in always led to `/tasks.html` then. They protect the R-06 fix against an open redirect.

**R-09 and R-10 were found later.** R-10 by the independent Codex review. R-09 through a flaky test from the same review. The Codex review stopped halfway (its answer was blocked by the OpenAI cybersecurity filter), so all its changes and tests were checked separately: the full suite, three repeats, the hunt, isolation.

**R-11 and R-12 came from the Codex review of stage 3.** The review again stopped on the OpenAI cybersecurity filter. Both findings were confirmed separately: on the server version before the fix exactly two of the 17 Codex tests fail; after the fix all 297 tests and the hunt over 20 defects pass.

**A mistake in my own R-05 fix, found by Codex:** a backslash was lost while the code was pasted, and the page number check `/^[1-9]\d*$/` became `/^[1-9]d*$/`. The address `?page=10` silently opened the first page. Fixed and pinned with a test for a multi-digit page number.

**A mistake in my own test:** the first version of the `next=` tests intercepted the pattern `**/*evil.example*`, which matched the address of our own sign-in page (`?next=…evil.example…`). The interception was changed to a host name check.

---

<a id="ru"></a>
[English](#real-findings) · **Русский**

# Реальные находки

Недоработки, найденные в TaskFlow при проверке классов ошибок из списка «топ-100 ошибок таск-трекеров» (Gemini). В отличие от [встроенных дефектов](../bug-catalog.md), они не закладывались намеренно.

Для каждой находки сначала написан тест, затем подтверждено, что он падает на исходной версии, и только потом сделано исправление.

| ID | Находка | Класс | Серьёзность |
| --- | --- | --- | --- |
| [R-01](R-01.md) | Невидимый текст принимается как непустой | Валидация ввода, Unicode | Средняя |
| [R-02](R-02.md) | Лимиты длины считают кодовые единицы UTF-16, а не видимые символы | Граничные значения, Unicode | Низкая |
| [R-03](R-03.md) | Длинное слово без пробелов ломает вёрстку списка | Вёрстка, граничные данные | Низкая |
| [R-04](R-04.md) | Чекбокс «выполнено» меньше минимального размера цели | Доступность (WCAG 2.2, критерий 2.5.8) | Низкая |
| [R-05](R-05.md) | Фильтр сбрасывается после возврата из карточки задачи | Состояние интерфейса, навигация | Низкая |
| [R-06](R-06.md) | Ссылка на задачу теряется при входе | Навигация, сценарий входа | Низкая |
| [R-07](R-07.md) | Удаление задачи без подтверждения | Защита от ошибок пользователя | Средняя |
| [R-09](R-09.md) | Форма отправляется до того, как готов скрипт страницы | Гонка при загрузке, утечка данных в адрес | Средняя |
| [R-10](R-10.md) | Изменение проходит после отзыва прав (TOCTOU) | CWE-367, A01:2025 | Высокая |
| [R-11](R-11.md) | Старые неудачи входа снова блокировали аккаунт на границе 15 минут | Граничное значение во времени | Низкая |
| [R-12](R-12.md) | JWT с `exp: 1e309` считался бессрочным | Переполнение числа в JSON | Низкая |
| [R-08](R-08.md) | Лимиты в интерфейсе не совпадают с сервером | Согласованность клиента и сервера | Низкая |
| [R-13](R-13.md) | Ранний ввод не отражался в счётчиках (в текущем коде закрыто восстановлением черновика) | Гонка при загрузке | Низкая |
| [R-14](R-14.md) | Хеши скриптов с CRLF/CR не совпадают с браузером | CSP, нормализация переводов строк | Высокая для затронутой копии |

**Прогон до исправлений:** 25 тестов из 28 падали. Проходили три: защита от «Zalgo»-текста (тогда ещё срабатывал старый лимит), сохранение ZWJ внутри видимого текста и `next=javascript:`. Ещё 4 теста на `next=` проходили до исправления по определению: тогда вход всегда вёл на `/tasks.html`. Они защищают исправление R-06 от открытого редиректа.

**R-09 и R-10 найдены позже.** R-10 — независимым ревью Codex. R-09 — по нестабильному тесту из того же ревью. Ревью Codex прервалось на середине (его ответ заблокировал фильтр OpenAI по кибербезопасности), поэтому все его правки и тесты проверены отдельно: полный набор, три повтора, охота, изоляция.

**R-11 и R-12 — ревью Codex этапа 3.** Ревью снова прервалось на фильтре OpenAI по кибербезопасности. Обе находки подтверждены отдельно: на версии сервера до исправления падают ровно два теста Codex из 17, после исправления проходят все 297 тестов и охота на 20 дефектов.

**Ошибка в моём исправлении R-05, найденная Codex:** при подстановке кода потерялась обратная косая черта, и проверка номера страницы `/^[1-9]\d*$/` превратилась в `/^[1-9]d*$/`. Адрес `?page=10` молча открывал первую страницу. Исправлено, закреплено тестом на многозначный номер страницы.

**Ошибка в собственном тесте:** первая версия тестов на `next=` перехватывала шаблон `**/*evil.example*`, который совпадал с адресом нашей же страницы входа (`?next=…evil.example…`). Перехват исправлен на проверку имени хоста.
