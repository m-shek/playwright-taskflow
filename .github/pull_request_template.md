## Change

Describe the problem and resulting behaviour. Link requirements/findings; record results or a reason for each N/A. / Опишите проблему и результат; укажите требования, проверки или причину N/A.

- [ ] PR-01 `npm run typecheck` passes. / Типы проверены.
- [ ] PR-02 Secure suite (`npm test`, BUGS unset) is green; record command and totals. / Безопасный прогон зелёный; команда и итоги указаны.
- [ ] PR-03 Full `npm run test:hunt` completes; report counts match CATALOG, every enabled defect caught. / Общая охота завершена, числа совпадают с CATALOG, все включённые дефекты пойманы.
- [ ] PR-04 Run `npm run test:hunt -- <ID>` for each touched detector: its failure expected, others pass. New defects: isolate every implemented ID. / Проверена изоляция изменённых детекторов; для новых дефектов — всех ID.
- [ ] PR-05 Reverse check: new regression test fails without the fix, passes with it; record evidence. / Новый регрессионный тест падает без исправления и проходит с ним.
- [ ] PR-06 Use roles/labels or test IDs; no CSS selector where a test ID fits. / Локаторы по роли, подписи или test ID; без заменяющего их CSS.
- [ ] PR-07 Requirements and traceability updated, including checklist test titles. / Требования, трассировка и названия тестов в чеклистах обновлены.
- [ ] PR-08 Documentation changes mirrored in EN + RU halves; `npm run docs:links` passes. / Правки документации повторены в обеих языковых частях; ссылки проверены.
- [ ] PR-09 DECISIONS.md and STATUS.md updated when relevant. / При необходимости обновлены решения и статус.
- [ ] PR-10 No secrets, tokens, outbox links or private test data in diff/evidence. / В правках и доказательствах нет секретов и личных данных.
- [ ] PR-11 Stacked PR (based on another branch): before the base PR is merged, retarget this PR to `main`; deleting the base branch first closes it. / PR поверх другой ветки: до слияния базового PR переключить этот PR на `main` — удаление базовой ветки закрывает его.
