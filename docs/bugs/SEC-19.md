<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-19] No limit on pageSize

| | |
| --- | --- |
| Class | API4:2023 · CWE-770 |
| Severity | Medium: one request loads and serializes an arbitrary amount of data |
| Enable | `BUGS=SEC-19 npm start` |
| Autotest | [tests/bugs/SEC-19.spec.ts](../../tests/bugs/SEC-19.spec.ts) |

## Steps

1. GET /api/tasks?pageSize=100000

## Expected result

422, field pageSize

## Actual result (with the defect on)

200, no limit is applied

## Recommendation

Check the upper bound of 50 (FR-11.3)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-19] Нет ограничения pageSize

| | |
| --- | --- |
| Реестр | API4:2023 · CWE-770 |
| Серьёзность | Средняя: один запрос выгружает и сериализует произвольный объём данных |
| Включение | `BUGS=SEC-19 npm start` |
| Автотест | [tests/bugs/SEC-19.spec.ts](../../tests/bugs/SEC-19.spec.ts) |

## Шаги

1. GET /api/tasks?pageSize=100000

## Ожидаемый результат

422, поле pageSize

## Фактический результат (с включённым дефектом)

200, лимит не применяется

## Рекомендация

Проверять верхнюю границу 50 (FR-11.3)
