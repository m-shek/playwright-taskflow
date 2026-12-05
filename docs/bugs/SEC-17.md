<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-17] The retired `/api/v0` returns any task without an owner check

| | |
| --- | --- |
| Class | A01:2025 · API9:2023 · CWE-862 |
| Severity | High: any signed-in user reads other people's tasks by iterating ids in an old, forgotten API |
| Enable | `BUGS=SEC-17 npm start` |
| Autotest | [tests/bugs/SEC-17.spec.ts](../../tests/bugs/SEC-17.spec.ts) |

## Steps

1. User A creates a task.
2. User B: `GET /api/v0/tasks/<A's task id>` with their own token.

## Expected result

410 Gone for everyone, the owner included (FR-23.1)

## Actual result (with the defect on)

200 and user A's task

## Recommendation

Switch old API versions off completely and keep an inventory of them (API9:2023)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-17] Выведенный из работы `/api/v0` отдаёт любую задачу без проверки владельца

| | |
| --- | --- |
| Реестр | A01:2025 · API9:2023 · CWE-862 |
| Серьёзность | Высокая: любой вошедший пользователь читает чужие задачи, перебирая id в старом API, о котором забыли |
| Включение | `BUGS=SEC-17 npm start` |
| Автотест | [tests/bugs/SEC-17.spec.ts](../../tests/bugs/SEC-17.spec.ts) |

## Шаги

1. Пользователь A создаёт задачу.
2. Пользователь B: `GET /api/v0/tasks/<id задачи A>` со своим токеном.

## Ожидаемый результат

410 Gone для всех, включая владельца (FR-23.1)

## Фактический результат (с включённым дефектом)

200 и задача пользователя A

## Рекомендация

Отключать старые версии API полностью и вести их инвентаризацию (API9:2023)
