**English** · [Русский](#ru)

# New planted defect checklist

Derived from [CLAUDE.md](../../CLAUDE.md#planted-defects), [catalogue](../bug-catalog.md) and the existing reports. This is a workflow for a future code change; it does not expand a docs-only task’s allowed files. Use a disposable local stand; do not publish a running vulnerable app. Record validation outcomes per ID.

- [ ] **CL-DEFECT-01** Choose an unused ID and one observable consequence tied to an existing requirement. Check CATALOG and planned IDs; do not count planned defects as implemented.
- [ ] **CL-DEFECT-02** Add one bug('ID') branch in app/, off by default, with an adjacent comment naming the ID and registry link/class. Preserve the correct secure path.
- [ ] **CL-DEFECT-03** Add the ID and description to CATALOG in app/bugs.js. Check unknown IDs still stop startup and enabled mode stays loopback-only with a warning/banner.
- [ ] **CL-DEFECT-04** Add docs/bug-catalog.md row: feature/requirement, registry category or functional class, observable detector consequence. Mirror both languages.
- [ ] **CL-DEFECT-05** Add the README defect-table row and detector link. Update implemented counts and coverage descriptions in both halves from the actual registry.
- [ ] **CL-DEFECT-06** Create `docs/bugs/<ID>.md` following [SEC-04](../bugs/SEC-04.md): title with ID; registry/class; severity and impact; enable/preconditions; numbered steps; expected; actual with defect on; recommendation tied to a real requirement; autotest link. English first, separator, Russian mirror.
- [ ] **CL-DEFECT-07** Create exactly one detector `tests/bugs/<ID>.spec.ts` using project fixtures. Put ID and registry link/class in its title. Call detects('ID') as the first test-body statement, before setup or requests.
- [ ] **CL-DEFECT-08** Assert the consequence, not the switch/code: data unavailable, forbidden mutation absent, limit held, script did not run. Check final state as well as status. Use unique data and controlled local services.
- [ ] **CL-DEFECT-09** Run npm run typecheck and npm test with BUGS unset. All tests including detectors pass in secure mode; record commands and totals.
- [ ] **CL-DEFECT-10** Run npm run test:hunt. Enabled detectors must actually fail their consequence assertion as expected through detects/test.fail. Unexpected pass, skip, retry or missing detector is not caught-defect evidence.
- [ ] **CL-DEFECT-11** For EVERY implemented ID in CATALOG run `npm run test:hunt -- <ID>` separately. It runs all detectors with only that defect on: its detector has the expected failure, all others pass normally. Resolve any cross-defect dependency.
- [ ] **CL-DEFECT-12** Review bug-report/bug-report.html and bug-report/results.json immediately after the full hunt; isolation overwrites evidence, so repeat the full hunt if needed. Enabled/present/caught counts equal CATALOG size, one detector per ID, no missing/skipped/duplicate/retried evidence. Secure passes are not caught defects.
- [ ] **CL-DEFECT-13** Reconcile registry, detectors, manual reports, README/catalogue counts. Run npm run test:report if reporter/count logic changed. Update requirements/traceability and DECISIONS/STATUS when relevant; keep generated evidence and secrets out of the diff.

---

<a id="ru"></a>
[English](#new-planted-defect-checklist) · **Русский**

# Чеклист добавления встроенного дефекта

Порядок по [CLAUDE.md](../../CLAUDE.md#planted-defects), [каталогу](../bug-catalog.md) и существующим отчётам. Описывает будущую правку кода и не расширяет список разрешённых файлов в задаче на документацию. Проверять на временном локальном стенде; не публиковать работающее уязвимое приложение. Сохранять результаты по каждому ID.

- [ ] **CL-DEFECT-01** Выбрать свободный ID и одно наблюдаемое последствие с существующим требованием. Проверить CATALOG и планы; запланированные дефекты не считать реализованными.
- [ ] **CL-DEFECT-02** Добавить одну ветку bug('ID') в app/, выключенную по умолчанию, с комментарием: ID и ссылка на реестр или класс ошибки. Сохранить корректную безопасную ветку.
- [ ] **CL-DEFECT-03** Добавить ID и описание в CATALOG в app/bugs.js. Проверить остановку при неизвестном ID и запуск режима дефектов только на loopback с предупреждением и баннером.
- [ ] **CL-DEFECT-04** Добавить строку docs/bug-catalog.md: функция и требование, категория реестра или функциональный класс, последствие для детектора. Повторить в обеих языковых частях.
- [ ] **CL-DEFECT-05** Добавить строку таблицы README со ссылкой на детектор. В обеих частях обновить число реализованных дефектов и описание покрытия по фактическому реестру.
- [ ] **CL-DEFECT-06** Создать `docs/bugs/<ID>.md` по [SEC-04](../bugs/SEC-04.md): заголовок с ID, реестр/класс, серьёзность и влияние, включение/условия, шаги, ожидаемое, фактическое при дефекте, рекомендация с требованием, ссылка на тест. Английский, разделитель, русская часть.
- [ ] **CL-DEFECT-07** Создать ровно один детектор `tests/bugs/<ID>.spec.ts` с фикстурами проекта. В названии указать ID и ссылку на реестр/класс. Первым выражением тела вызвать detects('ID'), до подготовки и запросов.
- [ ] **CL-DEFECT-08** Проверять последствие, а не переключатель или код: данные недоступны, запрещённая правка не прошла, лимит соблюдён, скрипт не выполнился. Кроме статуса проверить итоговое состояние. Использовать уникальные данные и подконтрольные локальные сервисы.
- [ ] **CL-DEFECT-09** Запустить npm run typecheck и npm test без BUGS. Весь набор, включая детекторы, проходит в безопасном режиме; записать команды и итоги.
- [ ] **CL-DEFECT-10** Запустить npm run test:hunt. Включённые детекторы должны ожидаемо упасть на проверке последствия через detects/test.fail. Неожиданный успех, пропуск, повтор или отсутствие детектора не подтверждают обнаружение.
- [ ] **CL-DEFECT-11** Для КАЖДОГО реализованного ID из CATALOG отдельно выполнить `npm run test:hunt -- <ID>`. Запускаются все детекторы с одним дефектом: ожидаемое падение только у его детектора, остальные проходят обычно. Устранить зависимости между детекторами.
- [ ] **CL-DEFECT-12** Проверить bug-report/bug-report.html и bug-report/results.json сразу после общей охоты; изоляция перезаписывает результаты, поэтому при необходимости повторить общую охоту. Числа включённых, представленных и пойманных равны размеру CATALOG; один детектор на ID, без пропусков, дублей и повторов. Успех в безопасном режиме не считать обнаружением.
- [ ] **CL-DEFECT-13** Сверить реестр, детекторы, ручные отчёты и числа README/каталога. При изменении репортера или подсчёта запустить npm run test:report. При необходимости обновить требования, трассировку и DECISIONS/STATUS; не включать сгенерированные результаты и секреты в правку.
