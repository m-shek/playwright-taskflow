**English** · [Русский](#ru)

# Test design checklist

When adding/reviewing tests, mark answered questions and record chosen inputs and expected state. Examples are existing tests, not a promise that every question is fully automated. Requirements: [1.0](../requirements.md), [2.0](../requirements-v2.md). Use unique data/fresh accounts; arrange incidental setup through the API.

## Equivalence classes

- [ ] **CL-DESIGN-EQ-01** Which inputs are valid, invalid type, empty, whitespace-only or invisible-only?
- [ ] **CL-DESIGN-EQ-02** Does each class have an explicit expected status and final state?
- [ ] **CL-DESIGN-EQ-03** Are new names separated from case-normalized duplicates, and real images from header-only imitations?

Examples:

- [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "rejects a duplicate email regardless of letter case" — Duplicate/new email classes.
- [tests/api/findings.api.spec.ts](../../tests/api/findings.api.spec.ts) — "a username made of invisible characters is rejected" — Invisible-only is empty.

## Boundary values

- [ ] **CL-DESIGN-BOUND-01** Have min−1/min/max/max+1 been checked for title 1–100, username 3–20, comment 1–1000 and up to five tags?
- [ ] **CL-DESIGN-BOUND-02** Are byte limits separate from grapheme limits (2 MB attachment; ten UTF-16 units per grapheme)?
- [ ] **CL-DESIGN-BOUND-03** Do limits accept exact values while overflow leaves stored state unchanged?

Examples:

- [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "exactly 2 MB is accepted" — Exact byte limit.
- [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "one byte over 2 MB is refused with 413" — Upper neighbour.
- [tests/api/findings.api.spec.ts](../../tests/api/findings.api.spec.ts) — "a title of 100 emoji is accepted, 101 is rejected" — Visible-character boundary.

## Decision tables

- [ ] **CL-DESIGN-DECISION-01** Have owner/editor/viewer/stranger × read/edit/delete/share combinations been enumerated with expected statuses?
- [ ] **CL-DESIGN-DECISION-02** Does comment deletion distinguish author, task owner and another viewer?
- [ ] **CL-DESIGN-DECISION-03** Does overdue combine open/done, absent/past/today/future due and effective time zone?

Examples:

- [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "an editor changes the task but cannot delete it or manage access" — Role/action decision row.
- [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "the author and the task owner may delete a comment, a viewer may not" — Author/owner permissions.

## State transitions

- [ ] **CL-DESIGN-STATE-01** Are open → done → open and existing → deleted → 404 exercised?
- [ ] **CL-DESIGN-STATE-02** Are viewer → editor → revoked and active → logged-out/blocked sessions checked using old tokens?
- [ ] **CL-DESIGN-STATE-03** Does reset valid → used/expired reject reuse without another password change?

Examples:

- [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "sharing again changes the role at once" — Role transition.
- [tests/api/admin.api.spec.ts](../../tests/api/admin.api.spec.ts) — "a blocked user loses current sessions and cannot log in again" — Blocking invalidates sessions.

## Error guessing

- [ ] **CL-DESIGN-GUESS-01** What breaks on zero tasks, tied timestamps, no due date or a page past the end?
- [ ] **CL-DESIGN-GUESS-02** Could null become text, percentage become NaN, or priority sort alphabetically?
- [ ] **CL-DESIGN-GUESS-03** Do malformed bodies, slow responses and interrupted downloads return controlled errors instead of hanging?

Examples:

- [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a new account has zeros and 0%" — Division by zero.
- [tests/api/task-order.api.spec.ts](../../tests/api/task-order.api.spec.ts) — "newest task comes first even when creation timestamps tie" — Stable tied-time order.

## Security

Project categories from [the catalogue](../bug-catalog.md#3-registry-coverage): OWASP Top 10:2025 A01 access control, A02 configuration, A04 cryptographic failures (session validation), A05 injection, A06 insecure design, A07 authentication, A08 data integrity, A09 logging, A10 exceptional conditions. A03 supply chain uses process/CI (`npm ci`, audit, pinned Actions), not a planted defect. API Top 10:2023 API1 object authorization, API2 authentication, API3 object properties, API4 resources, API5 function authorization, API6 sensitive business flows, API7 SSRF, API8 configuration, API9 inventory, API10 API consumption. Use the catalogue’s project-specific mapping.

- [ ] **CL-DESIGN-SECURITY-01** Does each sensitive operation recheck authentication, role, ownership and editable fields?
- [ ] **CL-DESIGN-SECURITY-02** Do hostile text, CSV, logs/errors and browser headers have explicit safe outcomes and unchanged-state assertions?
- [ ] **CL-DESIGN-SECURITY-03** Are avatar/download probes restricted to controlled local services and observable consequences?

Examples:

- [tests/api/profile.api.spec.ts](../../tests/api/profile.api.spec.ts) — "ignores fields that are not editable" — A01 / API3: mass assignment protection.
- [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "another origin gets no CORS headers, on requests and on preflights" — A02 / API8: origin configuration.
- [tests/api/security-log.api.spec.ts](../../tests/api/security-log.api.spec.ts) — "a login is logged with the user, the e-mail and the address, and without the password or the token" — A09: event evidence without credentials.

## Accessibility

- [ ] **CL-DESIGN-ACCESS-01** Can every form/action be reached and operated with keyboard only, visible focus and meaningful labels?
- [ ] **CL-DESIGN-ACCESS-02** Do dialogs cycle Tab/Shift+Tab, make background inert, close on Escape and restore trigger focus?
- [ ] **CL-DESIGN-ACCESS-03** At 375 px, do long words/comments wrap without horizontal scroll or hidden controls?

Examples:

- [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "Every form field has a label (UI-1, UI-10)" — Labels on login, registration, reset, task and dialog forms.

- [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "opens on the username field; Shift+Tab from it goes to the last button; Cancel returns focus" — Focus cycle and return.
- [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "delete dialog cancels on Escape and returns keyboard focus" — Keyboard cancellation.
- [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "long shared titles and comments fit at 375 pixels" — Narrow viewport.

## Unicode/i18n

- [ ] **CL-DESIGN-UNICODE-01** Are emoji/flags/families/combining accents counted as graphemes while oversized graphemes are capped?
- [ ] **CL-DESIGN-UNICODE-02** Are invisible-only inputs refused, valid ZWJ preserved, bidi/control characters in names rejected and ordinary RTL accepted?
- [ ] **CL-DESIGN-UNICODE-03** Do NFC/NFD searches agree, tab-title truncation preserve emoji and Cyrillic CSV cells round-trip?

Examples:

- [tests/api/findings.api.spec.ts](../../tests/api/findings.api.spec.ts) — "letters with combining accents count once" — Combining sequences.
- [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "ordinary right-to-left text is still a valid display name" — Positive RTL case alongside bidi rejection.
- [tests/api/export.api.spec.ts](../../tests/api/export.api.spec.ts) — "quotes commas, quotes and Cyrillic text so the file parses back exactly" — Cyrillic round trip.

## Time and time zones

- [ ] **CL-DESIGN-TIME-01** Is date-only due compared to calendar today in the profile zone, without accidentally using UTC/browser time?
- [ ] **CL-DESIGN-TIME-02** Are yesterday/today/tomorrow and DST tested with controlled clocks rather than real sleeps?
- [ ] **CL-DESIGN-TIME-03** Are reset 30 minutes, lock 15 minutes and session 8 hours checked just before and exactly at expiry?

Examples:

- [tests/bugs/FN-03.spec.ts](../../tests/bugs/FN-03.spec.ts) — "a task due today is not overdue late in the evening" — Los Angeles evening versus UTC date.
- [tests/bugs/FN-14.spec.ts](../../tests/bugs/FN-14.spec.ts) — "counts calendar days across the DST change" — Berlin calendar days across DST.
- [tests/api/auth-review.api.spec.ts](../../tests/api/auth-review.api.spec.ts) — "a reset link works just before 30 minutes but expires at the exact boundary" — Exact expiry.

## Concurrency/races

- [ ] **CL-DESIGN-RACE-01** Can simultaneous creates/uploads exceed 50 tasks or ten attachments?
- [ ] **CL-DESIGN-RACE-02** Do two same-version edits or reset confirmations have exactly one winner and a verified final state?
- [ ] **CL-DESIGN-RACE-03** After awaiting a slow request, are session/access/task existence rechecked immediately before writing data/files?

Examples:

- [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two sign-ups with one email at once: one account, the other gets 409" — Concurrent sign-ups preserve email uniqueness and only the winning password works.

- [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "of two parallel changes from the same version exactly one wins" — Optimistic update race.
- [tests/api/auth-review.api.spec.ts](../../tests/api/auth-review.api.spec.ts) — "concurrent reset confirmations consume the link once and only the winning password works" — Single-consumption race.
- [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "access is checked again after a slow upload: a revoked editor adds nothing" — Revocation during upload.

## Multi-tab sessions

- [ ] **CL-DESIGN-TABS-01** Does the same token keep its draft on Back while a new token, even for the same user, starts empty?
- [ ] **CL-DESIGN-TABS-02** Does logout/account change in B invalidate the old page in A, including task details and comments?
- [ ] **CL-DESIGN-TABS-03** Can startup typing or bfcache restoration ever submit old input with another token?

Examples:

- [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "signing out in a second tab takes the first tab off the old user draft at once" — Cross-tab logout.
- [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "the task page reloads for the new account when another tab signs in" — Task-page session binding.
- [tests/ui/bfcache.spec.ts](../../tests/ui/bfcache.spec.ts) — "a page restored from the cache after another user signed in is loaded again, without the old draft" — Real cached-page restoration.

---

<a id="ru"></a>
[English](#test-design-checklist) · **Русский**

# Чеклист тест-дизайна

При добавлении и ревью тестов отмечать вопросы, на которые получен ответ; записывать входы и ожидаемое состояние. Примеры — существующие тесты, а не обещание полного покрытия каждого вопроса. Требования: [1.0](../requirements.md), [2.0](../requirements-v2.md). Использовать уникальные данные и отдельные аккаунты; побочную подготовку выполнять через API.

## Классы эквивалентности

- [ ] **CL-DESIGN-EQ-01** Какие входы допустимы, неверного типа, пустые, из пробелов или только невидимых символов?
- [ ] **CL-DESIGN-EQ-02** Для каждого класса заданы ожидаемый статус и итоговое состояние?
- [ ] **CL-DESIGN-EQ-03** Новые имена отделены от дублей в другом регистре, а настоящие изображения — от подмены заголовка?

Примеры:

- [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "rejects a duplicate email regardless of letter case" — Классы занятой и новой почты.
- [tests/api/findings.api.spec.ts](../../tests/api/findings.api.spec.ts) — "a username made of invisible characters is rejected" — Невидимые символы без текста — пустой ввод.

## Граничные значения

- [ ] **CL-DESIGN-BOUND-01** Проверены min−1/min/max/max+1 для заголовка 1–100, имени 3–20, комментария 1–1000 и числа тегов до пяти?
- [ ] **CL-DESIGN-BOUND-02** Разделены лимиты байтов и графем: вложение 2 МБ; не больше десяти единиц UTF-16 на графему?
- [ ] **CL-DESIGN-BOUND-03** Точные границы принимаются, а превышение не меняет сохранённое состояние?

Примеры:

- [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "exactly 2 MB is accepted" — Точная граница размера.
- [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "one byte over 2 MB is refused with 413" — Соседнее значение выше границы.
- [tests/api/findings.api.spec.ts](../../tests/api/findings.api.spec.ts) — "a title of 100 emoji is accepted, 101 is rejected" — Граница видимых символов.

## Таблицы решений

- [ ] **CL-DESIGN-DECISION-01** Перечислены сочетания владелец/editor/viewer/посторонний × чтение/правка/удаление/доступ с ожидаемыми статусами?
- [ ] **CL-DESIGN-DECISION-02** Удаление комментария различает автора, владельца задачи и другого viewer?
- [ ] **CL-DESIGN-DECISION-03** Просрочка проверена по сочетаниям открыто/готово, нет срока/прошлое/сегодня/будущее и действующего пояса?

Примеры:

- [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "an editor changes the task but cannot delete it or manage access" — Строка решения по роли и действию.
- [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "the author and the task owner may delete a comment, a viewer may not" — Права автора и владельца.

## Переходы состояний

- [ ] **CL-DESIGN-STATE-01** Пройдены открыто → готово → открыто и существует → удалено → 404?
- [ ] **CL-DESIGN-STATE-02** Проверены viewer → editor → отозвано и активная сессия → выход/блокировка со старыми токенами?
- [ ] **CL-DESIGN-STATE-03** После перехода ссылки в использованную/истёкшую повтор отклоняется без новой смены пароля?

Примеры:

- [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "sharing again changes the role at once" — Смена роли.
- [tests/api/admin.api.spec.ts](../../tests/api/admin.api.spec.ts) — "a blocked user loses current sessions and cannot log in again" — Блокировка аннулирует сессии.

## Предугадывание ошибок

- [ ] **CL-DESIGN-GUESS-01** Что ломается при нуле задач, одинаковом времени создания, отсутствии срока и странице за концом списка?
- [ ] **CL-DESIGN-GUESS-02** Может ли null стать текстом, процент — NaN, а приоритет — сортироваться по алфавиту?
- [ ] **CL-DESIGN-GUESS-03** Неверные тела, медленные ответы и обрыв скачивания дают контролируемые ошибки, а не зависание?

Примеры:

- [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a new account has zeros and 0%" — Деление на ноль.
- [tests/api/task-order.api.spec.ts](../../tests/api/task-order.api.spec.ts) — "newest task comes first even when creation timestamps tie" — Устойчивый порядок при совпадении времени.

## Безопасность

Категории проекта из [каталога](../bug-catalog.md#3-registry-coverage): OWASP Top 10:2025 A01 контроль доступа, A02 конфигурация, A04 криптографические ошибки (проверка сессий), A05 инъекции, A06 ошибки проектирования, A07 аутентификация, A08 целостность данных, A09 журналирование, A10 исключительные ситуации. A03, цепочка поставок, проверяется процессом/CI (`npm ci`, аудит, закреплённые Actions), а не встроенным дефектом. API Top 10:2023 API1 права на объекты, API2 аутентификация, API3 свойства объектов, API4 ресурсы, API5 права на функции, API6 чувствительные бизнес-процессы, API7 SSRF, API8 конфигурация, API9 учёт версий и точек API, API10 потребление API. Использовать принятое в каталоге сопоставление.

- [ ] **CL-DESIGN-SECURITY-01** Каждая чувствительная операция повторно проверяет вход, роль, владельца и список изменяемых полей?
- [ ] **CL-DESIGN-SECURITY-02** Для опасного текста, CSV, журналов/ошибок и заголовков заданы безопасные результаты и проверки неизменности данных?
- [ ] **CL-DESIGN-SECURITY-03** Проверки аватаров/скачивания ограничены подконтрольными локальными сервисами и наблюдаемыми последствиями?

Примеры:

- [tests/api/profile.api.spec.ts](../../tests/api/profile.api.spec.ts) — "ignores fields that are not editable" — A01 / API3: защита от массового присваивания.
- [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "another origin gets no CORS headers, on requests and on preflights" — A02 / API8: настройка origin.
- [tests/api/security-log.api.spec.ts](../../tests/api/security-log.api.spec.ts) — "a login is logged with the user, the e-mail and the address, and without the password or the token" — A09: запись события без учётных секретов.

## Доступность

- [ ] **CL-DESIGN-ACCESS-01** Все формы/действия доступны с клавиатуры, с видимым фокусом и понятными подписями?
- [ ] **CL-DESIGN-ACCESS-02** Диалоги удерживают Tab/Shift+Tab, отключают фон, закрываются по Escape и возвращают фокус?
- [ ] **CL-DESIGN-ACCESS-03** При 375 px длинные слова/комментарии переносятся без горизонтальной прокрутки и скрытых элементов?

Примеры:

- [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "Every form field has a label (UI-1, UI-10)" — Подписи форм входа, регистрации, сброса, задач и диалогов.

- [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "opens on the username field; Shift+Tab from it goes to the last button; Cancel returns focus" — Цикл и возврат фокуса.
- [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "delete dialog cancels on Escape and returns keyboard focus" — Отмена клавиатурой.
- [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "long shared titles and comments fit at 375 pixels" — Узкий экран.

## Unicode и локализация

- [ ] **CL-DESIGN-UNICODE-01** Эмодзи/флаги/семьи/буквы с диакритикой считаются графемами, а чрезмерно большие графемы ограничены?
- [ ] **CL-DESIGN-UNICODE-02** Ввод из невидимых символов отклонён, допустимый ZWJ сохранён, bidi/управляющие символы в именах запрещены, обычный RTL принят?
- [ ] **CL-DESIGN-UNICODE-03** Поиск NFC/NFD совпадает, сокращение заголовка вкладки сохраняет эмодзи, кириллица в CSV не портится?

Примеры:

- [tests/api/findings.api.spec.ts](../../tests/api/findings.api.spec.ts) — "letters with combining accents count once" — Сочетания с диакритикой.
- [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "ordinary right-to-left text is still a valid display name" — Допустимый RTL рядом с проверками запрета bidi.
- [tests/api/export.api.spec.ts](../../tests/api/export.api.spec.ts) — "quotes commas, quotes and Cyrillic text so the file parses back exactly" — Кириллица после экспорта и разбора.

## Время и часовые пояса

- [ ] **CL-DESIGN-TIME-01** Срок без времени сравнивается с календарным сегодня в поясе профиля, без случайной подмены UTC/поясом браузера?
- [ ] **CL-DESIGN-TIME-02** Вчера/сегодня/завтра и смена летнего времени проверяются управляемыми часами, без реальных ожиданий?
- [ ] **CL-DESIGN-TIME-03** Истечение сброса через 30 минут, блокировки через 15 минут и сессии через 8 часов проверено перед границей и точно на ней?

Примеры:

- [tests/bugs/FN-03.spec.ts](../../tests/bugs/FN-03.spec.ts) — "a task due today is not overdue late in the evening" — Вечер Лос-Анджелеса и другая дата UTC.
- [tests/bugs/FN-14.spec.ts](../../tests/bugs/FN-14.spec.ts) — "counts calendar days across the DST change" — Календарные дни Берлина при смене времени.
- [tests/api/auth-review.api.spec.ts](../../tests/api/auth-review.api.spec.ts) — "a reset link works just before 30 minutes but expires at the exact boundary" — Точная граница истечения.

## Конкурентные запросы и гонки

- [ ] **CL-DESIGN-RACE-01** Одновременные создания/загрузки могут превысить 50 задач или десять вложений?
- [ ] **CL-DESIGN-RACE-02** У двух правок одной версии или подтверждений сброса ровно один победитель и проверенное итоговое состояние?
- [ ] **CL-DESIGN-RACE-03** После ожидания медленного запроса непосредственно перед записью повторно проверены сессия, доступ и наличие задачи?

Примеры:

- [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two sign-ups with one email at once: one account, the other gets 409" — Одновременная регистрация сохраняет уникальность почты; работает только пароль победителя.

- [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "of two parallel changes from the same version exactly one wins" — Гонка оптимистического обновления.
- [tests/api/auth-review.api.spec.ts](../../tests/api/auth-review.api.spec.ts) — "concurrent reset confirmations consume the link once and only the winning password works" — Однократное использование ссылки при гонке.
- [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "access is checked again after a slow upload: a revoked editor adds nothing" — Отзыв доступа во время загрузки.

## Сессии в нескольких вкладках

- [ ] **CL-DESIGN-TABS-01** Тот же токен сохраняет черновик при Назад, а новый, даже того же пользователя, начинает с пустой формы?
- [ ] **CL-DESIGN-TABS-02** Выход/смена аккаунта в B сбрасывает старую страницу A, включая задачу и комментарии?
- [ ] **CL-DESIGN-TABS-03** Ввод при загрузке или восстановление bfcache могут отправить старые данные с другим токеном?

Примеры:

- [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "signing out in a second tab takes the first tab off the old user draft at once" — Выход в соседней вкладке.
- [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "the task page reloads for the new account when another tab signs in" — Привязка страницы задачи к сессии.
- [tests/ui/bfcache.spec.ts](../../tests/ui/bfcache.spec.ts) — "a page restored from the cache after another user signed in is loaded again, without the old draft" — Восстановление настоящей кешированной страницы.
