# [N0t3b00k] (системное имя N0t3b00k)

Electron-блокнот в стиле Apple Notes с режимом доски. UNPNK × CLAUDE CODE.

## Чтение и запись заметок пользователя

Прочитай `docs/CLAUDE_READING_GUIDE.md`. Коротко:
- работай через MCP `n0t3b00k` (`nb_list` → `nb_read` → `nb_board`/`nb_create`); без MCP — через `vault/claude/`;
- видны только заметки с кнопкой CLAUDE, `vault/notes/` закрыт;
- доски — компактными строками, не JSON.

## Разработка

- Node портативный: `.tools/node/`. На диск C ничего не ставится, кэши npm и electron лежат в `.tools/`. Первая установка на новом ПК: `tools\setup.ps1`.
- Запуск: `N0t3b00k.vbs` (без консоли) или `N0t3b00k.cmd`.
- Профиль Electron: `.appdata/`. Данные: `vault/` (переопределяется переменной `NOTEBOOK_VAULT`).
- Код: `main.js` (окно, трей, глобальный хоткей и окно быстрой заметки, IPC, хранилище, шифрование личных заметок, протокол `nb://` с Range для видео, экспорт .n0t3, слежение за внешними правками), `preload.js`, `src/quick.html` + `src/js/quick.js` (быстрая заметка), `src/js/ascii.js` (ASCII-анимации интерфейса, не в редакторе), `src/js/lock.js` (экран пароля), `src/js/search.js` (поиск по всем заметкам), `src/js/notefind.js` (поиск в открытой заметке, Ctrl+F), `src/js/formula.js` (формулы в таблицах, как в Excel; общий с тестами), `src/js/hub.js` (первый запуск: язык → ключи и ник → модули → «Проснись, ник» → интерфейс собирается из кода; пасхалка: 7 кликов по обезьяне), `src/js/i18n.js` (английский: словарь фраз и шаблонов + наблюдатель DOM; пользовательский текст не переводится), `src/js/avatars.js` (25 ASCII-аватаров + секретный DATACENTER: плоские силуэты, генерирует `tools/make_avatars.py`), `src/js/achieve.js` (10 ачивок-пасхалок со сценами и выбором 1 из 3 секретных наград: темы, аватары, анимации меню, уведомления MORSE, заставка; зал ачивок — `trophy.exe` в Ctrl+K), HTML-вложения и просмотрщик с режимом PLAYABLE (`nb-html:` в тексте, заглушки mraid/dapi в `main.js`, MCP `nb_html`), `lib/ios-sync.js` (iPhone ↔ заметки через Gmail IMAP пользователя; учётка в `.appdata/ios-account.json`, пароль приложения зашифрован DPAPI, в хранилище не попадает), `lib/importers.js` (форматы, PureRef 2.x), `lib/sqlite-pages.js` (чтение страниц SQLite без заголовка), `src/js/shared.js` (Markdown, outline → дерево, компактный формат доски; общий с MCP), `src/js/{util,editor,board,app}.js`, `src/styles.css`, `mcp/server.js` (MCP для Claude Code и Codex: чтение частями и короткие пути `assets/…`, картинки на доске, действия с заметками и папками, экспорт и импорт; личные заметки — только через мост программы `vault/claude/.bridge.json`, пароль вводится в окне программы). Выбор ИИ (Claude / Codex) — C0NF1G → ИИ; скриншот области доски — камера в панели доски / Ctrl+Shift+S.
- Обновления: `lib/updater.js` (релизы github.com/unpnk/N0t3b00k; качается только `resources/app`, сумма SHA-256 обязательна), два zip для релиза делает `tools/release.js <сборка> <папка>`, проверка — `tests/update.js [exe]`.
- Сборка: `.tools\node\node.exe tools\build.js --vault <путь к vault>` → `dist/N0t3b00k/N0t3b00k.exe` (портативная, иконка через rcedit). В сборке данные лежат рядом с exe или там, куда указывает `n0t3b00k.json`.
- Аватары: `python tools/make_avatars.py` (рисует фигуры и переводит в ASCII шкалой логотипа) → `src/js/avatar-data.js`.
- Логотип и иконка (полутоновые точки, для мелких размеров крупнее): `python tools/make_logo.py assets/logo-src.png`.
- Темы: id в настройках прежние (paper, fog, bone, ink, phosphor), названия — хакерские группировки (ANONYMOUS, EQUATION, DEADCOW, LAZARUS, LULZSEC).
- Весь прогон одной командой: `.tools\node\node.exe tests\all.js` (независимые сценарии идут одновременно; `--quick` короче, `--exe …` на сборке). Окна тестов открываются на втором мониторе и не забирают фокус. `tests\ui.js … --size 1920x1080` задаёт размер окна, `--slot N` даёт своё хранилище для параллельного запуска. `v18.js`: доска 1.5 и поиск в заметке, `fuzz.js`: случайные действия и испорченные файлы, `formats.js`: все экраны в 8 форматах окна, `load.js`: процессор и память.
- Тесты: `.tools\node\node.exe tests\run.js` (импорт и экспорт), `.tools\node\node.exe tests\mcp.js` (MCP), `.tools\node\node.exe tests\logic.js` (формулы и планировщик синхронизации iPhone). UI-сценарии: `tests\ui.js` (по умолчанию selftest), `tests\ui.js v14.js v15.js v16.js v17.js` (функции 1.4 и «Правок 3–5»), `tests\ui.js en-first.js upgrade.js perf.js`, `tests\ui.js persist1.js persist2.js --keep` (перезапуск), с `--exe dist\N0t3b00k\N0t3b00k.exe` — то же на собранной версии. UI-самотест: `.tools\node\node.exe tests\ui.js` (сначала `tests\run.js` — он готовит файлы для импорта). Временное хранилище и скриншоты лежат в `.tools/tmp/ui-selftest`. `tests\ui.js look.js` — только скриншоты тем.
