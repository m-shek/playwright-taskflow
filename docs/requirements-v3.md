<a id="en"></a>
**English** · [Русский](#ru)

# TaskFlow 3.0 — kanban board (F-01): requirements

| | |
| --- | --- |
| Version | 3.0 (approved by the owner on 2026-12-27; implemented in stages K1–K4 on 2026-12-27, see section 9) |
| Based on | [Specification 1.0](requirements.md), [specification 2.0](requirements-v2.md), [backlog F-01](backlog.md), [bug catalogue](bug-catalog.md) |
| Date | 2026-12-27 |
| Decisions | Section 8: the owner accepted every proposal on 2026-12-27 |

## 1. Why a kanban board

The board is the most visual Playwright demo the project can have: `dragTo` and raw mouse moves, two browsers changing one board, a network that drops in the middle of a move, and an accessible alternative to dragging checked from the keyboard. It also hosts bug classes that the current features do not: lost and duplicated cards, order collisions, limits bypassed through a second path, and stale state between the board and the task page.

The board does not replace the task list: it is a second view of the same tasks.

## 2. Model

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-24.1 | Every user has one board, created on first use with three columns: "To do", "In progress", "Done". | — |
| FR-24.2 | Every task of the owner is on the owner's board in exactly one column at one position. A new task goes to the end of the first column. | FN-23 |
| FR-24.3 | Positions in a column are 0, 1, 2… without gaps or repeats after any sequence of moves, including simultaneous ones. | FN-24 |
| FR-24.4 | Exactly one column is the done column ("Done" at first). A card is in it if and only if its task is done (FR-3.9): moving a card in or out changes `done`, and changing `done` anywhere else (task list, task page, API) moves the card to the end of the done column or to the end of the first column. | FN-28 |
| FR-24.5 | The board is personal: tasks shared with the user stay in "Shared with me" (FR-14.4) and are not on that user's board. An editor of a shared task who changes `done` moves the card on the owner's board (FR-24.4). | SEC-21 |

## 3. Columns

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-25.1 | A board has 2 to 8 columns: the done column and at least one other, so an open task always has a place. A column name is 1–30 characters after trimming, unique on the board regardless of letter case. | — |
| FR-25.2 | The owner adds, renames and reorders columns. | — |
| FR-25.3 | A column that holds cards cannot be deleted: 409 naming the number of cards. The UI offers to move them to another column first. The done column and the last other column cannot be deleted (409); the done column can be renamed. | FN-27 |
| FR-25.4 | A column may have a WIP limit, 1–50, or none. The limit cannot be set below the number of cards already in the column (422). | — |

## 4. Moving cards

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-26.1 | `PATCH /api/tasks/:id/position` with `{ columnId, index }` moves a card; the other cards shift. The request carries `If-Match` with the task version (FR-18.3); an outdated version is 409. | FN-24 |
| FR-26.2 | `columnId` must be a column of the task owner's board, otherwise 404, as for a foreign task (FR-4.2). Only the owner moves cards: a user the task is shared with gets 403, as for deleting it (FR-14.2); a stranger gets 404. | SEC-20, SEC-21 |
| FR-26.3 | A move into a column at its WIP limit is refused with 409 and a clear message, whatever the path: dragging, the "Move to" menu, the keyboard, the API, a change of `done` (FR-24.4) or a new task (FR-24.2). Moving inside one column is always allowed. | FN-25, FN-26 |
| FR-26.4 | The UI moves the card at once and sends the request. If the request fails (network error, 409, 5xx), the card returns to where the server has it, a message says why, and the board is reloaded from the server. A card is never lost and never shown twice. | FN-22, FN-23 |
| FR-26.5 | A new move of a card waits until the previous move of the same card is answered: fast repeated dragging produces the moves in order, and the final position is the last one the user chose. | FN-23 |
| FR-26.6 | A board open in another tab or browser shows the current state after a reload; a move based on a stale board is answered with 409 and the board reloads (FR-26.4). Live updates without a reload are out of scope (section 7). | FN-24 |

## 5. Board UI and accessibility

| ID | Requirement | Defects |
| --- | --- | --- |
| UI-15 | The board is at `/board.html`, linked from the task list. A card shows the title, tags, priority and the due date with the Overdue mark (FR-17.4), and links to the task page. | — |
| UI-16 | Dragging is not the only way to move: every card has a "Move to" menu (column and position) that works from the keyboard (WCAG 2.5.7 Dragging Movements, 2.1.1 Keyboard). | FN-29, FN-25 |
| UI-17 | After a move, a live region announces "Moved \<title\> to \<column\>, position N of M"; focus stays on the moved card. | — |
| UI-18 | A column header shows the number of cards and the limit ("3 / 5"); a full column is marked visually and in text, not by color alone. | — |
| UI-19 | At 375 px the columns scroll sideways inside the board, the page itself does not (as UI-12); dragging works with touch. | — |

## 6. Planted defect candidates

New IDs continue the catalogue; each gets a switch, one detector and a manual report, as all current defects do. The list is a proposal; the final set is fixed after the requirements are approved.

| ID | Defect | Registry | Detector idea |
| --- | --- | --- | --- |
| SEC-20 | A card can be moved into a column of another user's board: the column is not checked against the task owner | A01:2025 · API1:2023 · CWE-639 | `PATCH …/position` with a foreign `columnId` gets 404, and the other board is unchanged |
| SEC-21 | An editor of a shared task can change its position on the owner's board through the API | A01:2025 · API5:2023 · CWE-285 | The editor's `PATCH …/position` gets 403; the owner's order is unchanged |
| FN-22 | A card disappears when the move request fails: the optimistic removal is not rolled back | Lost update in the UI | `page.route` aborts the move; the card is back in its column and the API still has it there |
| FN-23 | Two fast drags of one card show it twice / create two positions | Double submit | Two `dragTo` in a row with the first answer delayed: the card is on the board once, the API agrees |
| FN-24 | Two simultaneous moves into one column give two cards the same position | Race · CWE-362 | Parallel API moves from two sessions: positions are 0…n−1 without repeats |
| FN-25 | The WIP limit is checked when dragging, not in the "Move to" menu | Limit bypassed through a second path | The menu move into a full column is refused; the column still has its limit |
| FN-26 | The WIP limit is checked only in the browser: the API accepts the move | Client-side enforcement · API6:2023 | A direct API move into a full column gets 409 |
| FN-27 | Deleting a column with cards deletes the cards (or leaves them in no column) | Data loss | Delete gets 409; every task is still on the board |
| FN-28 | Moving a card out of Done does not clear `done` (or ticking `done` on the task page leaves the card in its column) | Stale derived state | The task's `done` and the card's column agree after each path |
| FN-29 | No keyboard alternative to dragging: the "Move to" menu is missing or does not take focus | WCAG 2.5.7, 2.1.1 | A card is moved to another column with the keyboard only |

## 7. Out of scope

- Live updates without a reload (WebSocket, server-sent events): the conflict cases are covered by versions and 409 (FR-26.6).
- Shared boards and board-level roles: the board is personal (FR-24.5). Two-browser scenarios use one account in two browsers, and an editor changing `done` of a shared task.
- Swimlanes, several boards per user, card colours and archiving.

## 8. Decisions

The owner accepted every proposal below on 2026-12-27.

| ID | Question | Decision |
| --- | --- | --- |
| Q-K1 | Personal board, or a board shared with other users with roles? | Personal (FR-24.5). Sharing doubles the access rules and is better as a later stage |
| Q-K2 | Is the done column tied to the task's `done` flag? | Yes (FR-24.4): otherwise the list and the board disagree, which is a bug class of its own (FN-28) |
| Q-K3 | Deleting a non-empty column: refuse, or move the cards automatically? | Refuse with 409 and let the UI offer the move (FR-25.3): nothing happens to data without a choice |
| Q-K4 | May a WIP limit be set below the current number of cards? | No, 422 (FR-25.4); the user moves cards out first |
| Q-K5 | Is a change of `done` allowed when the done column is full? | No, 409 (FR-26.3): one limit for every path. The task list shows the message |
| Q-K6 | How many columns at most? | 8 (FR-25.1): enough for a personal board, still fits at 375 px with sideways scrolling |
| Q-K7 | Drag-and-drop implementation | Native HTML drag-and-drop events for the mouse plus pointer events for touch, no library (NFR-5: no external dependencies) |

Two details were settled while building stage K1 and follow from the decisions above: a board keeps at least one column besides the done column (FR-25.1, FR-25.3), and a user the task is shared with gets 403 rather than 404 when moving it, as for deleting (FR-26.2).

## 9. Implementation order

| Stage | Content | Defects |
| --- | --- | --- |
| K1 | Data model and migration of existing tasks to the board; columns API; positions API with versions and WIP | SEC-20, SEC-21, FN-24, FN-26, FN-27 |
| K2 | Board page: columns, cards, dragging, "Move to" menu, announcements, 375 px | FN-25, FN-29 |
| K3 | Network failures and fast moves: rollback, ordered moves, reload on conflict; link with `done` | FN-22, FN-23, FN-28 |
| K4 | Detectors, manual reports, catalogue, CI in both modes, README | all of the above |

Every stage ends with green CI in both modes; the traceability check starts reading this file when stage K1 begins.

---

<a id="ru"></a>
[English](#en) · **Русский**

# TaskFlow 3.0 — канбан-доска (F-01): требования

| | |
| --- | --- |
| Версия | 3.0 (согласовано владельцем 27.12.2026; реализовано этапами K1–K4 27.12.2026, см. раздел 9) |
| Основа | [ТЗ 1.0](requirements.md#ru), [ТЗ 2.0](requirements-v2.md#ru), [бэклог F-01](backlog.md#ru), [каталог дефектов](bug-catalog.md#ru) |
| Дата | 27.12.2026 |
| Решения | Раздел 8: владелец принял все предложения 27.12.2026 |

## 1. Зачем канбан-доска

Доска — самая наглядная демонстрация Playwright, какая может быть в проекте: `dragTo` и низкоуровневые движения мыши, два браузера, меняющие одну доску, обрыв сети посреди перемещения и доступная альтернатива перетаскиванию, проверенная с клавиатуры. В ней живут классы ошибок, которых нет в текущих функциях: потерянные и задвоенные карточки, коллизии порядка, лимиты, обойдённые вторым путём, и рассинхрон между доской и страницей задачи.

Доска не заменяет список задач: это второй вид тех же задач.

## 2. Модель

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-24.1 | У каждого пользователя одна доска; она создаётся при первом обращении с тремя колонками: «To do», «In progress», «Done». | — |
| FR-24.2 | Каждая задача владельца стоит на его доске ровно в одной колонке на одной позиции. Новая задача попадает в конец первой колонки. | FN-23 |
| FR-24.3 | Позиции в колонке — 0, 1, 2… без пропусков и повторов после любой последовательности перемещений, в том числе одновременных. | FN-24 |
| FR-24.4 | Ровно одна колонка — колонка готовых (сначала «Done»). Карточка стоит в ней тогда и только тогда, когда задача выполнена (FR-3.9): перенос карточки в неё или из неё меняет `done`, а смена `done` в другом месте (список, страница задачи, API) переносит карточку в конец колонки готовых или в конец первой колонки. | FN-28 |
| FR-24.5 | Доска личная: задачи, к которым пользователю дали доступ, остаются в разделе «Shared with me» (FR-14.4) и на его доске не появляются. Редактор чужой задачи, меняющий `done`, переносит карточку на доске владельца (FR-24.4). | SEC-21 |

## 3. Колонки

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-25.1 | На доске от 2 до 8 колонок: колонка готовых и хотя бы одна другая, чтобы невыполненной задаче всегда было где стоять. Название колонки — 1–30 символов после обрезки пробелов, уникально на доске без учёта регистра. | — |
| FR-25.2 | Владелец добавляет, переименовывает и переставляет колонки. | — |
| FR-25.3 | Колонку с карточками удалить нельзя: 409 с числом карточек. Интерфейс предлагает сначала перенести их в другую колонку. Колонку готовых и последнюю другую колонку удалить нельзя (409); колонку готовых можно переименовать. | FN-27 |
| FR-25.4 | У колонки может быть лимит WIP 1–50 или не быть лимита. Лимит нельзя сделать меньше числа карточек в колонке (422). | — |

## 4. Перемещение карточек

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-26.1 | `PATCH /api/tasks/:id/position` с `{ columnId, index }` перемещает карточку; остальные сдвигаются. Запрос несёт `If-Match` с версией задачи (FR-18.3); устаревшая версия — 409. | FN-24 |
| FR-26.2 | `columnId` должен быть колонкой доски владельца задачи, иначе 404, как для чужой задачи (FR-4.2). Двигать карточки может только владелец: пользователь, которому дан доступ к задаче, получает 403, как при её удалении (FR-14.2); посторонний — 404. | SEC-20, SEC-21 |
| FR-26.3 | Перенос в колонку, достигшую лимита WIP, отклоняется с 409 и понятным сообщением, каким бы путём он ни шёл: перетаскивание, меню «Move to», клавиатура, API, смена `done` (FR-24.4) или новая задача (FR-24.2). Перестановка внутри одной колонки разрешена всегда. | FN-25, FN-26 |
| FR-26.4 | Интерфейс переносит карточку сразу и отправляет запрос. Если запрос не удался (ошибка сети, 409, 5xx), карточка возвращается туда, где она на сервере, сообщение объясняет причину, доска перезагружается с сервера. Карточка никогда не теряется и не показывается дважды. | FN-22, FN-23 |
| FR-26.5 | Новое перемещение карточки ждёт ответа на предыдущее перемещение той же карточки: быстрое повторное перетаскивание выполняется по порядку, итоговая позиция — последняя, выбранная пользователем. | FN-23 |
| FR-26.6 | Доска, открытая в другой вкладке или браузере, показывает текущее состояние после перезагрузки; перемещение по устаревшей доске получает 409, и доска перезагружается (FR-26.4). Обновление без перезагрузки — вне объёма (раздел 7). | FN-24 |

## 5. Интерфейс доски и доступность

| ID | Требование | Дефекты |
| --- | --- | --- |
| UI-15 | Доска находится на `/board.html`, ссылка на неё — в списке задач. Карточка показывает название, теги, приоритет и срок с отметкой Overdue (FR-17.4) и ведёт на страницу задачи. | — |
| UI-16 | Перетаскивание — не единственный способ: у каждой карточки есть меню «Move to» (колонка и позиция), работающее с клавиатуры (WCAG 2.5.7 Dragging Movements, 2.1.1 Keyboard). | FN-29, FN-25 |
| UI-17 | После перемещения live-область сообщает «Moved \<название\> to \<колонка\>, position N of M»; фокус остаётся на перемещённой карточке. | — |
| UI-18 | В заголовке колонки — число карточек и лимит («3 / 5»); заполненная колонка отмечена и визуально, и текстом, а не только цветом. | — |
| UI-19 | При ширине 375 px колонки прокручиваются вбок внутри доски, сама страница — нет (как UI-12); перетаскивание работает касанием. | — |

## 6. Кандидаты во встроенные дефекты

Новые ID продолжают каталог; каждый получает переключатель, один детектор и ручной отчёт, как все текущие дефекты. Список — предложение; итоговый набор фиксируется после согласования требований.

| ID | Дефект | Реестр | Идея детектора |
| --- | --- | --- | --- |
| SEC-20 | Карточку можно перенести в колонку чужой доски: колонка не сверяется с владельцем задачи | A01:2025 · API1:2023 · CWE-639 | `PATCH …/position` с чужим `columnId` получает 404, чужая доска не меняется |
| SEC-21 | Редактор чужой задачи может менять её позицию на доске владельца через API | A01:2025 · API5:2023 · CWE-285 | `PATCH …/position` редактора получает 403; порядок у владельца не меняется |
| FN-22 | Карточка исчезает, если запрос перемещения не удался: оптимистичное удаление не откатывается | Потерянное изменение в интерфейсе | `page.route` обрывает перемещение; карточка вернулась в колонку, и в API она там же |
| FN-23 | Два быстрых перетаскивания одной карточки показывают её дважды / создают две позиции | Повторная отправка | Два `dragTo` подряд с задержанным первым ответом: карточка на доске одна, API согласен |
| FN-24 | Два одновременных переноса в одну колонку дают двум карточкам одну позицию | Гонка · CWE-362 | Параллельные переносы через API из двух сессий: позиции 0…n−1 без повторов |
| FN-25 | Лимит WIP проверяется при перетаскивании, но не в меню «Move to» | Лимит обойдён вторым путём | Перенос через меню в заполненную колонку отклонён; лимит соблюдён |
| FN-26 | Лимит WIP проверяется только в браузере: API принимает перенос | Проверка на клиенте · API6:2023 | Прямой перенос через API в заполненную колонку получает 409 |
| FN-27 | Удаление колонки с карточками удаляет карточки (или оставляет их без колонки) | Потеря данных | Удаление получает 409; все задачи на доске |
| FN-28 | Перенос карточки из Done не снимает `done` (или галочка `done` на странице задачи оставляет карточку в её колонке) | Устаревшее производное состояние | `done` задачи и колонка карточки совпадают после каждого пути |
| FN-29 | Нет клавиатурной альтернативы перетаскиванию: меню «Move to» нет или оно не получает фокус | WCAG 2.5.7, 2.1.1 | Карточка переносится в другую колонку только с клавиатуры |

## 7. Вне объёма

- Обновление без перезагрузки (WebSocket, server-sent events): конфликты покрываются версиями и 409 (FR-26.6).
- Общие доски и роли на уровне доски: доска личная (FR-24.5). Сценарии с двумя браузерами — один аккаунт в двух браузерах и редактор, меняющий `done` чужой задачи.
- Дорожки (swimlanes), несколько досок у пользователя, цвета карточек и архив.

## 8. Решения

Владелец принял все предложения ниже 27.12.2026.

| ID | Вопрос | Решение |
| --- | --- | --- |
| Q-K1 | Личная доска или общая с другими пользователями и ролями? | Личная (FR-24.5). Совместный доступ удваивает правила доступа, его лучше сделать отдельным этапом |
| Q-K2 | Связана ли колонка готовых с флагом `done` задачи? | Да (FR-24.4): иначе список и доска расходятся, а это отдельный класс ошибок (FN-28) |
| Q-K3 | Удаление непустой колонки: отказ или автоматический перенос карточек? | Отказ с 409, интерфейс предлагает перенос (FR-25.3): с данными ничего не происходит без выбора пользователя |
| Q-K4 | Можно ли поставить лимит WIP меньше текущего числа карточек? | Нет, 422 (FR-25.4); сначала пользователь переносит карточки |
| Q-K5 | Разрешена ли смена `done`, когда колонка готовых заполнена? | Нет, 409 (FR-26.3): один лимит для всех путей. Список задач показывает сообщение |
| Q-K6 | Сколько колонок максимум? | 8 (FR-25.1): достаточно для личной доски и помещается на 375 px с прокруткой вбок |
| Q-K7 | Чем реализовать перетаскивание | Встроенные события HTML drag-and-drop для мыши и pointer events для касания, без библиотеки (NFR-5: без внешних зависимостей) |

Две детали уточнены при реализации этапа K1 и следуют из решений выше: на доске всегда остаётся хотя бы одна колонка кроме колонки готовых (FR-25.1, FR-25.3), а пользователь, которому дан доступ к задаче, при переносе получает 403, а не 404, как при удалении (FR-26.2).

## 9. Порядок реализации

| Этап | Содержание | Дефекты |
| --- | --- | --- |
| K1 | Модель данных и перенос существующих задач на доску; API колонок; API позиций с версиями и WIP | SEC-20, SEC-21, FN-24, FN-26, FN-27 |
| K2 | Страница доски: колонки, карточки, перетаскивание, меню «Move to», объявления, 375 px | FN-25, FN-29 |
| K3 | Обрывы сети и быстрые перемещения: откат, порядок перемещений, перезагрузка при конфликте; связь с `done` | FN-22, FN-23, FN-28 |
| K4 | Детекторы, ручные отчёты, каталог, CI в обоих режимах, README | все перечисленные |

Каждый этап заканчивается зелёным CI в обоих режимах; проверка трассировки начинает читать этот файл с началом этапа K1.
