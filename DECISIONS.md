**English** · [Русский](#ru)

# Maintenance decisions — 2026-12-14

- Integrate the two prepared bilingual documentation branches into one local maintenance branch. The existing public PR and remote branches stay unchanged until publication is approved.
- Keep the R-13 regression test, but omit the old counter patch: current `restoreDraft()` already recounts early input. This was verified by running the imported test with the old patch removed.
- Apply R-14 newline normalization in `pagePolicy()`, retaining LF in `.gitattributes` as additional protection. Without normalization the CRLF and CR checks fail; LF passes.
- Build defect evidence from actual Playwright results and the executable `CATALOG`, rather than counts copied into Markdown. A hunt is incomplete if an enabled detector is missing, skipped, duplicated, retried, or fails before its `detects` annotation.
- Keep generated HTML/JSON out of Git. CI publishes the hunt evidence beside the secure Playwright report only after both jobs pass. Test traces and session data do not enter the evidence JSON.
- Use `IDEA-*` identifiers for unimplemented backlog candidates so they do not reuse executable defect IDs. SEC-18 and FN-11 remain planned catalogue items, outside the implemented coverage count.
- Preserve the recorded independent-review gaps. Verification of this maintenance work is an author self-check; it does not replace independent review of stages 2, 3 and 6.
- Keep kanban (F-01) as the proposed next feature. Its product requirements and implementation are a separate step, after this maintenance work is accepted.

---

<a id="ru"></a>
[English](#maintenance-decisions--2026-12-14) · **Русский**

# Решения по доработкам — 14.12.2026

- Обе подготовленные части двуязычной документации объединяются в локальной рабочей ветке. Существующий публичный PR и удалённые ветки остаются без изменений до согласования публикации.
- Регрессионный тест R-13 сохранён, старая правка счётчиков не переносится: текущая `restoreDraft()` уже пересчитывает ранний ввод. Проверено запуском перенесённого теста без старой правки.
- Для R-14 добавлена нормализация переводов строк в `pagePolicy()`; LF в `.gitattributes` остаётся дополнительной защитой. Без нормализации проверки CRLF и CR падают, LF проходит.
- Витрина строится по фактическим результатам Playwright и исполняемому `CATALOG`, а не числам из Markdown. Охота не считается завершённой, если включённый детектор отсутствует, пропущен, дублируется, повторяется или падает до отметки `detects`.
- Сформированные HTML/JSON не хранятся в Git. CI публикует результаты охоты рядом с безопасным отчётом Playwright только после успеха обоих заданий. Трассировки и данные сессий в JSON витрины не включаются.
- Кандидаты в бэклоге получают идентификаторы `IDEA-*`, чтобы не занимать номера исполняемых дефектов. SEC-18 и FN-11 остаются планами каталога и не входят в число реализованных дефектов.
- Пробелы независимого ревью сохранены. Проверка этих доработок автором не заменяет независимое ревью этапов 2, 3 и 6.
- Канбан F-01 остаётся предложением следующей функции. Требования и реализация — отдельный шаг после принятия этих доработок.
