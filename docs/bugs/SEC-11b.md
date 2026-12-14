<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-11b] Password reset reveals whether an email is registered

| | |
| --- | --- |
| Class | A07:2025 · API2:2023 · CWE-204 |
| Severity | Medium: user enumeration for phishing and password guessing |
| Enable | `BUGS=SEC-11b npm start` |
| Autotest | [tests/bugs/SEC-11b.spec.ts](../../tests/bugs/SEC-11b.spec.ts) |

## Steps

1. POST /api/password-reset {"email":"<registered>"}.
2. POST /api/password-reset {"email":"nobody@example.test"}.
3. Compare the status and body of the responses.

## Expected result

Both responses are 202 with the same text (FR-19.1)

## Actual result (with the defect on)

For an unknown email, 404 "No account with this email"

## Recommendation

The same response for any valid address; the only difference is whether an email was sent

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-11b] Сброс пароля раскрывает, зарегистрирован ли email

| | |
| --- | --- |
| Реестр | A07:2025 · API2:2023 · CWE-204 |
| Серьёзность | Средняя: перечисление пользователей для фишинга и подбора паролей |
| Включение | `BUGS=SEC-11b npm start` |
| Автотест | [tests/bugs/SEC-11b.spec.ts](../../tests/bugs/SEC-11b.spec.ts) |

## Шаги

1. POST /api/password-reset {"email":"<зарегистрированный>"}.
2. POST /api/password-reset {"email":"nobody@example.test"}.
3. Сравнить код и тело ответов.

## Ожидаемый результат

Оба ответа 202 с одинаковым текстом (FR-19.1)

## Фактический результат (с включённым дефектом)

Для неизвестного email 404 «No account with this email»

## Рекомендация

Одинаковый ответ для любых корректных адресов; разница только в том, ушло ли письмо
