<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-06] Password hash and salt in API responses

| | |
| --- | --- |
| Class | API3:2023 · CWE-200 |
| Severity | High: offline password cracking from leaked hashes |
| Enable | `BUGS=SEC-06 npm start` |
| Autotest | [tests/bugs/SEC-06.spec.ts](../../tests/bugs/SEC-06.spec.ts) |

## Steps

1. POST /api/users or POST /api/login, GET /api/me.

## Expected result

No hash, salt or password in the response

## Actual result (with the defect on)

hash and salt fields in the user object

## Recommendation

A separate serialization function without secrets (FR-12.4)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-06] Хеш и соль пароля в ответах API

| | |
| --- | --- |
| Реестр | API3:2023 · CWE-200 |
| Серьёзность | Высокая: офлайн-подбор паролей по утёкшим хешам |
| Включение | `BUGS=SEC-06 npm start` |
| Автотест | [tests/bugs/SEC-06.spec.ts](../../tests/bugs/SEC-06.spec.ts) |

## Шаги

1. POST /api/users или POST /api/login, GET /api/me.

## Ожидаемый результат

В ответе нет hash, salt, password

## Фактический результат (с включённым дефектом)

Поля hash и salt в объекте user

## Рекомендация

Отдельная функция сериализации без секретов (FR-12.4)
