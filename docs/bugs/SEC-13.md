<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-13] After sign-in `?next=` leads to an external site (open redirect)

| | |
| --- | --- |
| Class | A01:2025 · CWE-601 |
| Severity | Medium: a phishing link looks like a TaskFlow address, but after sign-in opens someone else's site |
| Enable | `BUGS=SEC-13 npm start` |
| Autotest | [tests/bugs/SEC-13.spec.ts](../../tests/bugs/SEC-13.spec.ts) |

## Steps

1. Open `/?next=https://evil.example/login`.
2. Sign in with valid credentials.

## Expected result

Redirect to `/tasks.html`: only internal addresses are allowed (FR-21.4, the protection from R-06)

## Actual result (with the defect on)

The browser goes to `https://evil.example/login`

## Recommendation

Check `next` on the client: only a path on our own origin (function `safeNext`)

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-13] После входа `?next=` уводит на внешний сайт (open redirect)

| | |
| --- | --- |
| Реестр | A01:2025 · CWE-601 |
| Серьёзность | Средняя: фишинговая ссылка выглядит как адрес TaskFlow, а после входа открывает чужой сайт |
| Включение | `BUGS=SEC-13 npm start` |
| Автотест | [tests/bugs/SEC-13.spec.ts](../../tests/bugs/SEC-13.spec.ts) |

## Шаги

1. Открыть `/?next=https://evil.example/login`.
2. Войти верными данными.

## Ожидаемый результат

Переход на `/tasks.html`: разрешены только внутренние адреса (FR-21.4, защита из R-06)

## Фактический результат (с включённым дефектом)

Браузер уходит на `https://evil.example/login`

## Рекомендация

Проверять `next` на клиенте: только путь на своём origin (функция `safeNext`)
