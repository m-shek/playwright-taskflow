<a id="en"></a>
**English** · [Русский](#ru)

# [SEC-09] Attachment download builds the path from the file name (path traversal)

| | |
| --- | --- |
| Class | A01:2025 · CWE-22 |
| Severity | High: other people's files on the server are read through a `../…` name |
| Enable | `BUGS=SEC-09 npm start` |
| Autotest | [tests/bugs/SEC-09.spec.ts](../../tests/bugs/SEC-09.spec.ts) |

## Steps

1. The victim attaches `secret.txt` to their task.
2. The attacker attaches to their own task a file named `../<victim's task id>/secret.txt` with content `decoy`.
3. The attacker downloads their attachment.

## Expected result

`decoy` is returned: the file is stored under a generated name, the original name is for display only (FR-16.2)

## Actual result (with the defect on)

The victim's file content is returned

## Recommendation

Store files under random names and look them up by the database id, not by the client's name

---

<a id="ru"></a>
[English](#en) · **Русский**

# [SEC-09] Скачивание вложения строит путь из имени файла (path traversal)

| | |
| --- | --- |
| Реестр | A01:2025 · CWE-22 |
| Серьёзность | Высокая: через имя `../…` читаются чужие файлы на сервере |
| Включение | `BUGS=SEC-09 npm start` |
| Автотест | [tests/bugs/SEC-09.spec.ts](../../tests/bugs/SEC-09.spec.ts) |

## Шаги

1. Жертва прикрепляет `secret.txt` к своей задаче.
2. Злоумышленник прикрепляет к своей задаче файл с именем `../<id задачи жертвы>/secret.txt` и содержимым `decoy`.
3. Злоумышленник скачивает своё вложение.

## Ожидаемый результат

Возвращается `decoy`: файл хранится под сгенерированным именем, исходное имя только для показа (FR-16.2)

## Фактический результат (с включённым дефектом)

Возвращается содержимое файла жертвы

## Рекомендация

Хранить файлы под случайными именами и искать их по идентификатору из базы, а не по имени от клиента
