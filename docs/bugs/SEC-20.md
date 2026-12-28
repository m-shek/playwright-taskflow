<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-20] A card can be moved onto another user's board

| | |
| --- | --- |
| Class | A01:2025 · API1:2023 · CWE-639 |
| Severity | High: a user plants a task on someone else's board; it shows up there with its title and tags |
| Enable | `BUGS=SEC-20 npm start` |
| Autotest | [tests/bugs/SEC-20.spec.ts](../../tests/bugs/SEC-20.spec.ts) |

## Steps

1. User B opens GET /api/board and notes the id of the "To do" column (an id can also leak through a screenshot or a shared link).
2. User A sends PATCH /api/tasks/<A's task>/position with `{"columnId": "<B's column>", "index": 0}`.

## Expected result

404 "Column not found"; B's board is unchanged (FR-26.2).

## Actual result (with the defect on)

200: A's task now appears on B's board.

## Recommendation

Look the column up on the task owner's board (`WHERE id = ? AND owner_id = ?`), not by id alone.

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-20] Карточку можно перенести на чужую доску

| | |
| --- | --- |
| Реестр | A01:2025 · API1:2023 · CWE-639 |
| Серьёзность | Высокая: пользователь подбрасывает задачу на чужую доску; она видна там с названием и тегами |
| Включение | `BUGS=SEC-20 npm start` |
| Автотест | [tests/bugs/SEC-20.spec.ts](../../tests/bugs/SEC-20.spec.ts) |

## Шаги

1. Пользователь B открывает GET /api/board и запоминает id колонки «To do» (id может утечь и через скриншот или общую ссылку).
2. Пользователь A отправляет PATCH /api/tasks/<задача A>/position с `{"columnId": "<колонка B>", "index": 0}`.

## Ожидаемый результат

404 «Column not found»; доска B не меняется (FR-26.2).

## Фактический результат (с включённым дефектом)

200: задача A появилась на доске B.

## Рекомендация

Искать колонку на доске владельца задачи (`WHERE id = ? AND owner_id = ?`), а не только по id.
