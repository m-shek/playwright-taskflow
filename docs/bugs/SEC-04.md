<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-04] Privilege escalation through mass assignment

| | |
| --- | --- |
| Class | A01:2025 · API3:2023 · CWE-915 |
| Severity | Critical: any user becomes an administrator |
| Enable | `BUGS=SEC-04 npm start` |
| Autotest | [tests/bugs/SEC-04.spec.ts](../../tests/bugs/SEC-04.spec.ts) |

## Steps

1. Sign in as an ordinary user.
2. PATCH /api/me {"displayName":"x","role":"admin"}
3. GET /api/admin/users

## Expected result

The role field is ignored, the role stays user

## Actual result (with the defect on)

The admin role is saved

## Recommendation

An explicit list of editable fields (FR-13.1)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-04] Повышение привилегий через mass assignment

| | |
| --- | --- |
| Реестр | A01:2025 · API3:2023 · CWE-915 |
| Серьёзность | Критическая: любой пользователь становится администратором |
| Включение | `BUGS=SEC-04 npm start` |
| Автотест | [tests/bugs/SEC-04.spec.ts](../../tests/bugs/SEC-04.spec.ts) |

## Шаги

1. Войти обычным пользователем.
2. PATCH /api/me {"displayName":"x","role":"admin"}
3. GET /api/admin/users

## Ожидаемый результат

Поле role проигнорировано, роль user

## Фактический результат (с включённым дефектом)

Роль admin сохранена

## Рекомендация

Явный список изменяемых полей (FR-13.1)
