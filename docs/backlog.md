<a id="en"></a>
**English** · [Русский](#ru)

# TaskFlow — backlog of possible improvements

Ideas that are not in the current plan (stages 1–7 of [requirements-v2.md](requirements-v2.md)) but may be taken later. Each entry is a candidate, not a commitment.

| | |
| --- | --- |
| Created | 2026-11-29 |
| Source | A "top 100 task-tracker bugs" list from Gemini. It has no sources (links to issues and changelogs), so its items are treated as bug classes, not confirmed facts. The numbers in the "Gemini" column are that list's numbering |
| Statuses | `idea` — not assessed · `candidate` — value and size are clear · `rejected` — with a reason |

Candidate IDs are not executable `BUGS` values. The former FN-12…FN-17 candidates are now IDEA-FN-01…06; their old numbers belong to different implemented defects. See [current status and priorities](../STATUS.md).

## 1. New planted defects for existing and planned features

| ID | Defect | Feature | Registry | How to catch | Gemini | Status |
| --- | --- | --- | --- | --- | --- | --- |
| IDEA-FN-01 | Optimistic update without rollback: on a network drop the task looks done | "Done" checkbox | — | `page.route(...).abort()`, then reload: the state matches the server | 1 | done as FN-30: [requirements-v3-1.md](requirements-v3-1.md) |
| IDEA-FN-02 | The "overdue" badge is lit on a done task | Due dates (stage 5) | — | `page.clock` + badge check | 44 | done as FN-31: [requirements-v3-1.md](requirements-v3-1.md) |
| IDEA-FN-03 | "0 days left" when the deadline is 23 hours away | Due dates (stage 5) | — | `page.clock` at the day boundary | 47 | done as FN-32: [requirements-v3-1.md](requirements-v3-1.md) |
| IDEA-FN-04 | The date format does not follow the locale | Due dates (stage 5) | — | Contexts `locale: 'ru-RU'` and `'en-US'` | 45 | done as FN-33a/b: [requirements-v3-1.md](requirements-v3-1.md) |
| IDEA-FN-05 | A blank screen from outdated settings in `localStorage` | Saved filters | A10:2025 | Inject the old format through `addInitScript` | 82 | idea |
| IDEA-FN-06 | A keyboard shortcut fires while typing text | Keyboard shortcuts (section 2) | — | Typing in the search field does not open a dialog | 87 | idea |
| IDEA-SEC-20 | The password reset link is built from the `Host` header (reset link poisoning) | Password reset (stage 3) | A07:2025 · CWE-640 | A request with a spoofed `Host`, check the link in `/api/dev/outbox` | 97 | done as SEC-22: [requirements-v3-1.md](requirements-v3-1.md) |
| IDEA-SEC-06b | The owner's email in responses about shared tasks | Sharing | API3:2023 · CWE-200 | Walk the JSON, as in the SEC-06 detector | 35 | done as SEC-23: [requirements-v3-1.md](requirements-v3-1.md) |
| IDEA-SEC-21 | An `@user` mention reveals the task title to someone without access | Mentions (section 2) | A01:2025 | The recipient's notification has no task title | 59 | idea |
| IDEA-SEC-22 | A user without access to the task can be made its assignee | Assignees (section 2) | A01:2025 · API1:2023 | `PATCH assigneeId` of a stranger → 422 | 32 | idea |

## 2. New features that host many bug classes

| ID | Feature | Which bugs it hosts | Why it is interesting for the portfolio | Size | Gemini | Status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Kanban board: columns, drag and drop, positions, WIP limit | A card lost on a network drop, duplicates on fast dragging, position collisions between two users, bypassing WIP through a menu, deleting a column with cards | The most visual Playwright demo: `dragTo`, two browsers at once, network interception | Large (a separate stage) | 1–14 | done: [requirements-v3.md](requirements-v3.md) |
| F-02 | Subtasks | A "task is its own subtask" cycle, orphaned subtasks when the parent is deleted | Graph logic entirely in the API | Medium | 22 | candidate |
| F-03 | Recurring tasks | 29 February in a non-leap year, duplicate occurrences, a shift on a time zone change | `page.clock` fast-forwards years | Medium | 40, 42 | candidate |
| F-04 | Assignees and a "My tasks" filter | Assigning a stranger (IDEA-SEC-22), the filter misses tasks where the user is the assignee, not the author | BOLA and filter logic | Medium | 32, 49 | idea |
| F-05 | Notifications and mentions | Notifications about one's own actions, a leak through a mention (IDEA-SEC-21), the unread counter does not reset | Security and functionality in one feature | Medium | 58, 59, 62 | idea |
| F-06 | Importing tasks from JSON | `null` fields instead of empty strings, mass assignment (import with someone else's `ownerId`), lost links | Robustness to input data | Medium | 66, 70 | idea |
| F-07 | Filter by several tags | AND instead of OR, the counter does not match the results | Combination logic | Small | 52, 54 | idea |
| F-08 | Keyboard shortcuts | Firing while typing text (IDEA-FN-06), conflicts with browser shortcuts | Keyboard scenarios | Small | 87 | idea |
| F-09 | Dark theme | Low contrast in code and quotes, theme flicker on load | Contrast checks without external libraries | Small | 83, 95 | idea |
| F-10 | Changing the email in the profile | Changing to an address already taken without a check, no re-confirmation | Uniqueness and account takeover | Small | 75 | idea |

## 3. Rejected

| Topic | Gemini | Reason |
| --- | --- | --- |
| WebSockets and real-time sync | 57 | A lot of infrastructure for one bug class |
| OAuth through Google and GitHub | 73 | Needs external services and accounts |
| An endless webhook loop | 68 | Needs an external webhook receiver |
| Memory leaks, N+1 queries | 80, 81 | Local measurements are unreliable, many false positives |
| CSRF on sign-out via GET | 76 | Not applicable: the token is sent in a header, the browser does not send it by itself |
| Small visual effects: double scrollbar, favicon, animations, Safari and touch | 4, 85, 88, 99 | Low value for a client, unstable in autotests |

## 4. Taken into work

| Gemini | What | Where |
| --- | --- | --- |
| 27, 50, 65, 77, 79, 89, 94, 98, 100 | Eight real defects found by probing the current version | [docs/findings/](findings/) |

## 5. Open after the review of 2026-12

All three items were closed on 2026-12-27 (see [DECISIONS.md](../DECISIONS.md)):

| Topic | How it was closed |
| --- | --- |
| New-task draft | `page-token.js` saves the draft from the first keystroke; the owner mark is a synchronous 64-bit hash (UI-13) |
| Avatar DNS | At most two lookups at once, a short queue, 503 with `Retry-After` when it is full (FR-13.5) |
| Security log | 90 days and at most 100 000 rows (FR-22.5) |

---

<a id="ru"></a>
[English](#en) · **Русский**

# TaskFlow — реестр потенциальных доработок

Идеи, которые не входят в текущий план (этапы 1–7 из [requirements-v2.md](requirements-v2.md)), но могут быть взяты позже. Каждая запись — кандидат, а не обязательство.

| | |
| --- | --- |
| Создан | 2026-11-29 |
| Источник | Список «топ-100 ошибок таск-трекеров» от Gemini. Источников (ссылок на issue и ченджлоги) в нём нет, поэтому пункты рассматриваются как классы ошибок, а не как подтверждённые факты. Номера в колонке «Gemini» — нумерация того списка |
| Статусы | `идея` — не оценено · `кандидат` — понятна ценность и объём · `отклонено` — с причиной |

Идентификаторы идей не являются значениями `BUGS`. Прежние кандидаты FN-12…FN-17 теперь обозначены IDEA-FN-01…06: старые номера заняты другими реализованными дефектами. См. [текущее состояние и приоритеты](../STATUS.md).

## 1. Новые встроенные дефекты для существующих и запланированных функций

| ID | Дефект | Функция | Реестр | Как ловить | Gemini | Статус |
| --- | --- | --- | --- | --- | --- | --- |
| IDEA-FN-01 | Оптимистичное обновление без отката: при обрыве сети задача выглядит выполненной | Чекбокс «выполнено» | — | `page.route(...).abort()`, затем перезагрузка: состояние совпадает с сервером | 1 | сделано как FN-30: [requirements-v3-1.md](requirements-v3-1.md#ru) |
| IDEA-FN-02 | Значок «просрочено» горит у выполненной задачи | Сроки (этап 5) | — | `page.clock` + проверка значка | 44 | сделано как FN-31: [requirements-v3-1.md](requirements-v3-1.md#ru) |
| IDEA-FN-03 | «Осталось 0 дней», когда до срока 23 часа | Сроки (этап 5) | — | `page.clock` на границе суток | 47 | сделано как FN-32: [requirements-v3-1.md](requirements-v3-1.md#ru) |
| IDEA-FN-04 | Формат даты не следует локали | Сроки (этап 5) | — | Контексты `locale: 'ru-RU'` и `'en-US'` | 45 | сделано как FN-33a/b: [requirements-v3-1.md](requirements-v3-1.md#ru) |
| IDEA-FN-05 | Белый экран из-за устаревших настроек в `localStorage` | Сохранённые фильтры | A10:2025 | Подложить старый формат через `addInitScript` | 82 | идея |
| IDEA-FN-06 | Горячая клавиша срабатывает при вводе текста | Горячие клавиши (раздел 2) | — | Ввод в поле поиска не открывает окно | 87 | идея |
| IDEA-SEC-20 | Ссылка сброса пароля строится из заголовка `Host` (подмена ссылки сброса) | Сброс пароля (этап 3) | A07:2025 · CWE-640 | Запрос с подменённым `Host`, проверка ссылки в `/api/dev/outbox` | 97 | сделано как SEC-22: [requirements-v3-1.md](requirements-v3-1.md#ru) |
| IDEA-SEC-06b | Email владельца в ответах про общие задачи | Совместный доступ | API3:2023 · CWE-200 | Обход JSON, как в детекторе SEC-06 | 35 | сделано как SEC-23: [requirements-v3-1.md](requirements-v3-1.md#ru) |
| IDEA-SEC-21 | Упоминание `@user` раскрывает название задачи тому, у кого нет доступа | Упоминания (раздел 2) | A01:2025 | Уведомление получателя без заголовка задачи | 59 | идея |
| IDEA-SEC-22 | Исполнителем можно назначить пользователя без доступа к задаче | Исполнители (раздел 2) | A01:2025 · API1:2023 | `PATCH assigneeId` чужого пользователя → 422 | 32 | идея |

## 2. Новые функции, в которых живёт много классов ошибок

| ID | Функция | Какие ошибки она принимает | Чем интересна для портфолио | Объём | Gemini | Статус |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Канбан-доска: колонки, перетаскивание, позиции, лимит WIP | Потеря карточки при обрыве сети, дубли при быстром перетаскивании, коллизии позиций у двух пользователей, обход WIP через меню, удаление колонки с карточками | Самая наглядная демонстрация Playwright: `dragTo`, два браузера одновременно, подмена сети | Большой (отдельный этап) | 1–14 | сделано: [requirements-v3.md](requirements-v3.md#ru) |
| F-02 | Подзадачи | Цикл «задача — подзадача самой себя», осиротевшие подзадачи при удалении родителя | Логика графов полностью в API | Средний | 22 | кандидат |
| F-03 | Повторяющиеся задачи | 29 февраля в невисокосный год, дубли повторов, сдвиг при смене часового пояса | `page.clock` перематывает годы | Средний | 40, 42 | кандидат |
| F-04 | Исполнители и фильтр «Мои задачи» | Назначение постороннего (IDEA-SEC-22), фильтр не видит задачи, где пользователь исполнитель, а не автор | BOLA и логика фильтров | Средний | 32, 49 | идея |
| F-05 | Уведомления и упоминания | Уведомления о собственных действиях, утечка через упоминание (IDEA-SEC-21), счётчик непрочитанного не сбрасывается | Безопасность и функциональность в одной функции | Средний | 58, 59, 62 | идея |
| F-06 | Импорт задач из JSON | Поля `null` вместо пустых строк, mass assignment (импорт с чужим `ownerId`), потеря связей | Устойчивость к входным данным | Средний | 66, 70 | идея |
| F-07 | Фильтр по нескольким тегам | И вместо ИЛИ, счётчик не совпадает с выдачей | Логика комбинаций | Малый | 52, 54 | идея |
| F-08 | Горячие клавиши | Срабатывание при вводе текста (IDEA-FN-06), конфликт с сочетаниями браузера | Клавиатурные сценарии | Малый | 87 | идея |
| F-09 | Тёмная тема | Низкий контраст в коде и цитатах, мигание темы при загрузке | Проверка контраста без внешних библиотек | Малый | 83, 95 | идея |
| F-10 | Смена email в профиле | Смена на уже занятый адрес без проверки, нет повторного подтверждения | Уникальность и захват аккаунта | Малый | 75 | идея |

## 3. Отклонено

| Тема | Gemini | Причина |
| --- | --- | --- |
| WebSockets и синхронизация в реальном времени | 57 | Большая инфраструктура ради одного класса ошибок |
| OAuth через Google и GitHub | 73 | Нужны внешние сервисы и учётные записи |
| Бесконечный цикл вебхуков | 68 | Нужен внешний получатель вебхуков |
| Утечки памяти, N+1 запросов | 80, 81 | Локальные измерения ненадёжны, много ложных срабатываний |
| CSRF при выходе через GET | 76 | Неприменимо: токен передаётся в заголовке, браузер не отправляет его сам |
| Мелкие визуальные эффекты: двойной скроллбар, фавиконка, анимации, Safari и тач | 4, 85, 88, 99 | Низкая ценность для заказчика, нестабильно в автотестах |

## 4. Взято в работу

| Gemini | Что | Где |
| --- | --- | --- |
| 27, 50, 65, 77, 79, 89, 94, 98, 100 | Восемь реальных недоработок, найденных зондом в текущей версии | [docs/findings/](findings/) |

## 5. Открыто после ревью 12.2026

Все три пункта закрыты 27.12.2026 (см. [DECISIONS.md](../DECISIONS.md#ru)):

| Тема | Как закрыт |
| --- | --- |
| Черновик новой задачи | `page-token.js` сохраняет черновик с первого нажатия; отметка владельца — синхронный 64-битный хеш (UI-13) |
| DNS аватара | Не больше двух поисков одновременно, короткая очередь, 503 с `Retry-After` при её заполнении (FR-13.5) |
| Журнал безопасности | 90 дней и не больше 100 000 строк (FR-22.5) |
