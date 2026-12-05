<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-02b] Revoked access keeps working

| | |
| --- | --- |
| Class | A01:2025 · API1:2023 · CWE-639 |
| Severity | High: a former member reads and changes the task |
| Enable | `BUGS=SEC-02b npm start` |
| Autotest | [tests/bugs/SEC-02b.spec.ts](../../tests/bugs/SEC-02b.spec.ts) |

## Steps

1. A shares a task with B as `editor`; B opens it once (GET /api/tasks/:id).
2. A revokes access: DELETE /api/tasks/:id/shares/:userId.
3. B again: GET /api/tasks/:id and PATCH /api/tasks/:id.

## Expected result

404 for both requests

## Actual result (with the defect on)

200: the permission cache is not cleared on revoke

## Recommendation

Clear the permission cache on any access change (FR-14.3)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-02b] Отозванный доступ продолжает работать

| | |
| --- | --- |
| Реестр | A01:2025 · API1:2023 · CWE-639 |
| Серьёзность | Высокая: бывший участник читает и меняет задачу |
| Включение | `BUGS=SEC-02b npm start` |
| Автотест | [tests/bugs/SEC-02b.spec.ts](../../tests/bugs/SEC-02b.spec.ts) |

## Шаги

1. A делится задачей с B как `editor`, B один раз открывает её (GET /api/tasks/:id).
2. A отзывает доступ: DELETE /api/tasks/:id/shares/:userId.
3. B снова: GET /api/tasks/:id и PATCH /api/tasks/:id.

## Ожидаемый результат

404 на оба запроса

## Фактический результат (с включённым дефектом)

200: кэш прав не сброшен при отзыве

## Рекомендация

Сбрасывать кэш прав при любом изменении доступа (FR-14.3)
