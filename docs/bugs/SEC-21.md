<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-21] An editor of a shared task rearranges the owner's board

| | |
| --- | --- |
| Class | A01:2025 · API5:2023 · CWE-285 |
| Severity | Medium: the editor may change the task, but the board and its order belong to the owner (FR-24.5) |
| Enable | `BUGS=SEC-21 npm start` |
| Autotest | [tests/bugs/SEC-21.spec.ts](../../tests/bugs/SEC-21.spec.ts) |

## Steps

1. The owner shares a task with user B as `editor`.
2. B sends PATCH /api/tasks/<task>/position with a column of the owner's board.

## Expected result

403 "Only the owner can move cards on the board"; the owner's order is unchanged (FR-26.2).

## Actual result (with the defect on)

200: the card moves on the owner's board.

## Recommendation

Allow position changes to the owner only; the editor role covers the task's fields, not the board.

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-21] Редактор чужой задачи переставляет доску владельца

| | |
| --- | --- |
| Реестр | A01:2025 · API5:2023 · CWE-285 |
| Серьёзность | Средняя: редактор может менять задачу, но доска и порядок на ней принадлежат владельцу (FR-24.5) |
| Включение | `BUGS=SEC-21 npm start` |
| Автотест | [tests/bugs/SEC-21.spec.ts](../../tests/bugs/SEC-21.spec.ts) |

## Шаги

1. Владелец даёт пользователю B доступ к задаче с ролью `editor`.
2. B отправляет PATCH /api/tasks/<задача>/position с колонкой доски владельца.

## Ожидаемый результат

403 «Only the owner can move cards on the board»; порядок у владельца не меняется (FR-26.2).

## Фактический результат (с включённым дефектом)

200: карточка перемещается на доске владельца.

## Рекомендация

Разрешать менять позицию только владельцу; роль редактора распространяется на поля задачи, а не на доску.
