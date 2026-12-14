<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-02a] A viewer edits a shared task

| | |
| --- | --- |
| Class | A01:2025 · API1:2023 · CWE-285 |
| Severity | High: changing someone else's data without the right to |
| Enable | `BUGS=SEC-02a npm start` |
| Autotest | [tests/bugs/SEC-02a.spec.ts](../../tests/bugs/SEC-02a.spec.ts) |

## Steps

1. User A shares a task with B as `viewer` (POST /api/tasks/:id/shares).
2. B: PATCH /api/tasks/:id {"title":"Changed"}

## Expected result

403, the task is unchanged

## Actual result (with the defect on)

200, the title is changed

## Recommendation

Check the access role before a change (FR-14.1)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-02a] Наблюдатель изменяет общую задачу

| | |
| --- | --- |
| Реестр | A01:2025 · API1:2023 · CWE-285 |
| Серьёзность | Высокая: изменение чужих данных без права |
| Включение | `BUGS=SEC-02a npm start` |
| Автотест | [tests/bugs/SEC-02a.spec.ts](../../tests/bugs/SEC-02a.spec.ts) |

## Шаги

1. Пользователь A делится задачей с B как `viewer` (POST /api/tasks/:id/shares).
2. B: PATCH /api/tasks/:id {"title":"Changed"}

## Ожидаемый результат

403, задача не изменилась

## Фактический результат (с включённым дефектом)

200, название изменено

## Рекомендация

Проверять роль доступа перед изменением (FR-14.1)
