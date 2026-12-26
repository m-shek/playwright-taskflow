**English** · [Русский](#ru)

# Manual smoke checklist

Budget: 10–15 minutes: auth 2, tasks/search/summary 4, file/sharing/comments 4, reset/logout 3. Use secure mode with BUGS unset. In a fresh PowerShell terminal in the repo run `$env:DEV_OUTBOX = "1"`, then `npm start`. The default in-memory database resets on restart; stop this disposable server after the pass. Prepare account B in another browser profile, a small text file and local yesterday/tomorrow dates. Keep outbox links and session tokens out of reports. [Regression](regression.md) holds requirement/test mappings.

- [ ] **CL-SMOKE-01** Register A with a unique username/email and a password of 8–64 characters. Expect automatic sign-in and an empty task list.
- [ ] **CL-SMOKE-02** Log out and log in as A; reload. Expect the task list and a session that survives reload.
- [ ] **CL-SMOKE-03** Create Smoke release with tag qa, high priority and yesterday’s due date. Expect one open task with these values and Overdue.
- [ ] **CL-SMOKE-04** Edit title/tags/priority via authenticated PATCH /api/tasks/:id using a local HTTP client or DevTools request replay; the UI has no title editor. Re-read the task and reload: edits persist. On its page change due to tomorrow: Overdue disappears immediately.
- [ ] **CL-SMOKE-05** Search by the edited title and tag; clear search. Select Open, Done, All. Expect matching rows and exactly one active filter.
- [ ] **CL-SMOKE-06** Complete the task, inspect Done, then reopen it. Expect movement between filters; total/done/overdue and percentage follow the changes.
- [ ] **CL-SMOKE-07** Upload a small .txt attachment on the task page, download it and compare name/content. Expect the original bytes.
- [ ] **CL-SMOKE-08** Share with B as viewer. In B’s separate browser profile open Shared with me: read/download/comment allowed, editing unavailable. As A change B to editor; confirm B can save a new due date.
- [ ] **CL-SMOKE-09** As B post **bold**, `code` and an HTML tag in a comment. Expect author and safe markup; HTML stays literal. Delete the comment as its author or task owner.
- [ ] **CL-SMOKE-10** As A revoke B. Refresh/open as B: task disappears from shared tasks and details are unavailable.
- [ ] **CL-SMOKE-11** Delete as A: cancel confirmation first (task remains), then confirm. Expect no row and summary total 0, completion 0%.
- [ ] **CL-SMOKE-12** Log out A; use Forgot password. Open `GET /api/dev/outbox?to=<URL-encoded-A-email>` locally and follow the newest message.link on the app origin. Set a new password: success, link token removed from the address, new login works and old password fails.
- [ ] **CL-SMOKE-13** Log out again and open /tasks.html directly. Expect login with no old-account data. Record the result and failed CL IDs.

---

<a id="ru"></a>
[English](#manual-smoke-checklist) · **Русский**

# Чеклист быстрой ручной проверки

Время: 10–15 минут: вход 2, задачи/поиск/статистика 4, файлы/доступ/комментарии 4, сброс/выход 3. Безопасный режим, BUGS не задана. В новом терминале PowerShell из репозитория выполнить `$env:DEV_OUTBOX = "1"`, затем `npm start`. База по умолчанию в памяти и очищается после перезапуска; после проверки остановить временный сервер. Подготовить аккаунт B в другом профиле браузера, небольшой файл и вчерашнюю/завтрашнюю дату своего пояса. Не включать ссылки outbox и токены сессий в отчёт. Привязки к требованиям и тестам — в [регрессии](regression.md).

- [ ] **CL-SMOKE-01** Зарегистрировать A с уникальными именем и почтой и паролем 8–64 символа. Ожидается автоматический вход и пустой список.
- [ ] **CL-SMOKE-02** Выйти и войти как A, обновить страницу. Ожидается список задач; обновление сохраняет сессию.
- [ ] **CL-SMOKE-03** Создать Smoke release с тегом qa, приоритетом high и вчерашним сроком. Ожидается одна открытая задача с этими значениями и Overdue.
- [ ] **CL-SMOKE-04** Изменить заголовок, теги и приоритет авторизованным PATCH /api/tasks/:id через локальный HTTP-клиент или повтор запроса в DevTools: редактора заголовка в интерфейсе нет. Повторно запросить задачу и обновить список: правки сохранены. На странице задачи перенести срок на завтра: Overdue исчезает сразу.
- [ ] **CL-SMOKE-05** Найти задачу по изменённому заголовку и тегу, очистить поиск. Выбрать Open, Done, All. Ожидаются подходящие строки и один активный фильтр.
- [ ] **CL-SMOKE-06** Выполнить задачу, проверить Done, вернуть в открытые. Задача переходит между фильтрами; статистика и процент меняются соответственно.
- [ ] **CL-SMOKE-07** На странице задачи загрузить небольшой .txt, скачать и сравнить имя и содержимое. Байты совпадают с исходным файлом.
- [ ] **CL-SMOKE-08** Дать B доступ viewer. В отдельном профиле B открыть Shared with me: доступны чтение, скачивание и комментарии, правка запрещена. От A сменить роль B на editor и проверить сохранение нового срока от B.
- [ ] **CL-SMOKE-09** От B добавить комментарий с **жирным**, `кодом` и HTML-тегом. Видны автор и безопасная разметка; HTML остаётся текстом. Удалить комментарий от автора или владельца задачи.
- [ ] **CL-SMOKE-10** От A отозвать доступ B. Обновить список и открыть задачу от B: её нет среди общих, данные недоступны.
- [ ] **CL-SMOKE-11** Удалить от A: сначала отменить подтверждение (задача остаётся), затем подтвердить. Строки нет, всего 0 и выполнение 0%.
- [ ] **CL-SMOKE-12** Выйти из A; запросить Forgot password. Локально открыть `GET /api/dev/outbox?to=<почта-A-в-URL-кодировке>` и перейти по message.link из свежего письма на том же адресе приложения. Задать новый пароль: успех, токен ссылки убран из адреса, новый пароль работает, старый — нет.
- [ ] **CL-SMOKE-13** Снова выйти и открыть /tasks.html напрямую. Ожидается вход без данных старого аккаунта. Записать итог и ID неудачных проверок.
