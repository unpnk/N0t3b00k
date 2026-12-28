// Interface language. The UI is written in Russian; in English mode a dictionary translates every piece of
// interface text as it appears in the DOM (text nodes + title/placeholder/aria-label), including toasts and menus.
// User content (notes, titles, board text, folder names, search snippets) is never touched.
'use strict';
const I18N = (() => {
  let lang = 'ru';
  // ---------- exact phrases (trimmed text) ----------
  const D = {
    // title bar / chrome
    'Скрыть / показать панели (Ctrl+\\)': 'Hide / show panels (Ctrl+\\)', 'Поиск по всем заметкам (Ctrl+K)': 'Search all notes (Ctrl+K)', 'ПОИСК': 'SEARCH',
    'Импорт файлов (Ctrl+O)': 'Import files (Ctrl+O)', 'ИМПОРТ': 'IMPORT', 'Поверх всех окон (Ctrl+Shift+P)': 'Always on top (Ctrl+Shift+P)', 'ПОВЕРХ': 'ON TOP',
    'Настройки: аккаунт, вид, язык, клавиши': 'Settings: account, look, language, keys', 'Свернуть в трей (окно спрячется, хоткей быстрой заметки продолжит работать)': 'Hide to tray (the quick note hotkey keeps working)',
    'Свернуть': 'Minimize', 'Развернуть': 'Maximize', 'Закрыть': 'Close', 'Клик — следующая анимация': 'Click — next animation', 'ЗАМЕТОК': 'NOTES', 'Аккаунт': 'Account',
    'Новая заметка (Ctrl+N)': 'New note (Ctrl+N)', '+ НОВАЯ': '+ NEW', '✕ ОЧИСТИТЬ': '✕ EMPTY',
    'ВЫБЕРИТЕ ЗАМЕТКУ ИЛИ СОЗДАЙТЕ НОВУЮ — CTRL+N': 'PICK A NOTE OR CREATE ONE — CTRL+N', 'ПЕРЕТАЩИТЕ ФАЙЛ В ОКНО, ЧТОБЫ ИМПОРТИРОВАТЬ': 'DROP A FILE ON THE WINDOW TO IMPORT',
    'Папка': 'Folder', 'Вид заметки': 'Note view', 'Только текст (Ctrl+E — текст ↔ доска)': 'Text only (Ctrl+E — text ↔ board)', 'ТЕКСТ': 'TEXT',
    'Текст слева, доска справа (Ctrl+Shift+E)': 'Text left, board right (Ctrl+Shift+E)', 'РЯДОМ': 'SPLIT', 'Только доска (Ctrl+E — текст ↔ доска)': 'Board only (Ctrl+E — text ↔ board)', 'ДОСКА': 'BOARD',
    'Разрешить Claude Code читать эту заметку': 'Let Claude Code read this note', 'Действия': 'Actions', 'Без названия': 'Untitled',
    '+ СТРОКА': '+ ROW', '+ СТОЛБЕЦ': '+ COLUMN', '− СТРОКА': '− ROW', '− СТОЛБЕЦ': '− COLUMN', '✕ ТАБЛИЦА': '✕ TABLE',
    'Уменьшить': 'Zoom out', 'Сбросить масштаб': 'Reset zoom', 'Увеличить': 'Zoom in', 'Показать всё (F)': 'Show everything (F)', 'Остановить все видео': 'Pause all videos', 'Запустить все видео': 'Play all videos',
    'КОЛЕСО — МАСШТАБ · ПРОБЕЛ / СКМ — ПЕРЕМЕЩЕНИЕ · ДВОЙНОЙ КЛИК — ТЕКСТ': 'WHEEL — ZOOM · SPACE / MMB — PAN · DOUBLE CLICK — TEXT',
    'ЧТО ИЩЕМ?': 'WHAT ARE WE LOOKING FOR?', 'ПОИСК ПО ВСЕМ ЗАМЕТКАМ': 'SEARCH ALL NOTES', '↑↓ ВЫБОР · ENTER ОТКРЫТЬ · ESC ЗАКРЫТЬ': '↑↓ SELECT · ENTER OPEN · ESC CLOSE',
    'ОТМЕНА': 'CANCEL', 'НАЖМИТЕ КЛАВИШУ': 'PRESS A KEY', 'ESC — ОТМЕНА · BACKSPACE — СБРОСИТЬ': 'ESC — CANCEL · BACKSPACE — CLEAR', 'ОТПУСТИТЕ ФАЙЛЫ ДЛЯ ИМПОРТА': 'RELEASE FILES TO IMPORT',
    'НЕДАВНИЕ': 'RECENT', '▚ ЛИЧНЫЕ ЗАКРЫТЫ': '▚ PRIVATE IS LOCKED', 'Введите пароль, чтобы искать и по ним': 'Enter the password to search them too', 'НИЧЕГО НЕ НАЙДЕНО': 'NOTHING FOUND', 'пусто': 'empty',
    // quick note
    '[N0t3b00k] · быстрая заметка': '[N0t3b00k] · quick note', 'БЫСТРАЯ ЗАМЕТКА': 'QUICK NOTE', 'ВЫБОР ПАПКИ': 'PICK A FOLDER', 'СОХРАНЕНО': 'SAVED', 'ПУСТО — НАПИШИТЕ ЧТО-НИБУДЬ': 'EMPTY — WRITE SOMETHING',
    'Первая строка — заголовок\nдальше — текст. Markdown работает: - список, [] задача, ## заголовок': 'First line — the title\nthen the text. Markdown works: - list, [] task, ## heading',
    'CTRL+ENTER — СОХРАНИТЬ · ESC — СКРЫТЬ': 'CTRL+ENTER — SAVE · ESC — HIDE', '✕ УДАЛИТЬ': '✕ DISCARD', 'СОХРАНИТЬ →': 'SAVE →', 'КУДА ПОЛОЖИТЬ?': 'WHERE TO PUT IT?', 'ИМЯ ПАПКИ': 'FOLDER NAME',
    '1–9 — ПАПКА · ENTER — БЕЗ ПАПКИ · ESC — НАЗАД': '1–9 — FOLDER · ENTER — NO FOLDER · ESC — BACK', 'БЕЗ ПАПКИ': 'NO FOLDER', 'НОВАЯ ПАПКА': 'NEW FOLDER', '[ ОШИБКА ]': '[ ERROR ]', 'НЕ УДАЛОСЬ СОХРАНИТЬ': 'COULD NOT SAVE',
    // hotkey list
    'ПРИЛОЖЕНИЕ': 'APP', 'Поиск по всем заметкам': 'Search all notes', 'Новая заметка': 'New note', 'Фильтр списка': 'Filter the list', 'Импорт файла': 'Import a file', 'Текст ↔ доска': 'Text ↔ board',
    'Текст и доска рядом': 'Text and board side by side', 'Текст → схема': 'Text → diagram', 'Поверх всех окон': 'Always on top', 'Скрыть панели (кнопка ≡)': 'Hide panels (≡ button)',
    'Во весь экран: только заметка': 'Full screen: the note only', 'Закрыть личные заметки': 'Lock private notes', 'ГЛОБАЛЬНО · ИЗ ЛЮБОЙ ПРОГРАММЫ': 'GLOBAL · FROM ANY APP', 'Быстрая заметка': 'Quick note',
    'ДОСКА · УДЕРЖАНИЕ ИЛИ НАЖАТИЕ': 'BOARD · HOLD OR PRESS', 'Панорама': 'Pan', 'Размер выделенного': 'Resize selection', 'Перемещение выделенного': 'Move selection', 'Масштаб холста': 'Zoom canvas',
    'ДОСКА · ИНСТРУМЕНТЫ': 'BOARD · TOOLS', 'Показать всё (фокус)': 'Show everything (focus)', 'Выбор': 'Select', 'Рука': 'Hand', 'Стикер': 'Sticky', 'Текст': 'Text', 'Прямоугольник': 'Rectangle',
    'Эллипс': 'Ellipse', 'Стрелка': 'Arrow', 'Карандаш': 'Pencil', 'Изображение': 'Image', 'Изображение или видео': 'Image or video', 'УДЕРЖ': 'HOLD', 'НАЖ': 'PRESS', 'Удержание или нажатие': 'Hold or press',
    // C0NF1G
    'АККАУНТ': 'ACCOUNT', 'ВИД И ЯЗЫК': 'LOOK & LANGUAGE', 'КЛАВИШИ': 'KEYS', 'ЛИЧНОЕ': 'PRIVATE', 'ОКНО': 'WINDOW', 'О ПРОГРАММЕ': 'ABOUT', 'Закрыть (Esc)': 'Close (Esc)',
    'ОПЕРАТОР': 'OPERATOR', 'НИКНЕЙМ': 'NICKNAME', 'АВАТАР': 'AVATAR', 'СЕТЬ С КОЛЛЕГАМИ': 'TEAM NETWORK', 'ОБЩАЯ СЕТЬ': 'SHARED NETWORK',
    'Скоро: приглашайте коллег и делите с ними папки. Аккаунт и ник уже готовы для этого.': 'Soon: invite colleagues and share folders with them. Your account and nickname are ready for it.', 'СКОРО': 'SOON',
    'ЯЗЫК': 'LANGUAGE', 'ЯЗЫК ИНТЕРФЕЙСА': 'INTERFACE LANGUAGE', 'Меню, подсказки и сообщения. Ваши заметки не переводятся.': 'Menus, hints and messages. Your notes are never translated.',
    'ТЕМА': 'THEME', 'ТЕКСТ ЗАМЕТОК': 'NOTE TEXT', 'РАЗМЕР': 'SIZE', 'ШИРИНА СТРОКИ': 'LINE WIDTH', 'Насколько широко тянется текст': 'How wide the text runs', 'УЗКО': 'NARROW', 'АЧИВКИ': 'ACHIEVEMENTS', 'Поиск в открытой заметке': 'Find in this note', 'Найти в заметке': 'Find in the note', 'НАЙТИ В ЗАМЕТКЕ': 'FIND IN THE NOTE', 'Предыдущее (Shift+Enter)': 'Previous (Shift+Enter)', 'Следующее (Enter)': 'Next (Enter)', 'Закрыть поиск (Esc)': 'Close the search (Esc)', 'Тоньше линия': 'Thinner line', 'Толще линия': 'Thicker line', 'Толщина линии': 'Line weight', 'Выровнять по левому краю (Alt+A)': 'Align left (Alt+A)', 'Выровнять по центру по горизонтали (Alt+H)': 'Align horizontal centres (Alt+H)', 'Выровнять по правому краю (Alt+D)': 'Align right (Alt+D)', 'Выровнять по верхнему краю (Alt+W)': 'Align top (Alt+W)', 'Выровнять по центру по вертикали (Alt+V)': 'Align vertical centres (Alt+V)', 'Выровнять по нижнему краю (Alt+S)': 'Align bottom (Alt+S)', 'Равные промежутки по горизонтали (Alt+Shift+H)': 'Distribute horizontally (Alt+Shift+H)', 'Равные промежутки по вертикали (Alt+Shift+V)': 'Distribute vertically (Alt+Shift+V)', 'Собрать в ряд': 'Pack into a row', 'Собрать в столбец': 'Pack into a column', 'Скриншот области (Ctrl+Shift+S)': 'Screenshot an area (Ctrl+Shift+S)', 'Скриншот области доски': 'Board area screenshot', 'СКРИНШОТ ДОСКИ': 'BOARD SCREENSHOT', 'КУДА': 'WHERE', 'Камера в панели доски или Ctrl+Shift+S: выделили область — готово': 'The camera in the board panel or Ctrl+Shift+S: drag a frame and it is done', 'БУФЕР': 'CLIPBOARD', 'ДИСК': 'DISK', 'ОБА': 'BOTH', 'КАЧЕСТВО': 'QUALITY', 'Во сколько раз чётче, чем на экране': 'How many times sharper than on screen', 'ФОРМАТ': 'FORMAT', 'PNG — без потерь, JPG — легче': 'PNG is lossless, JPG is lighter', 'ПАПКА': 'FOLDER', 'ВЫБРАТЬ': 'CHOOSE', 'ДОСКА ПУСТАЯ': 'THE BOARD IS EMPTY', 'СКРИНШОТ НЕ ПОЛУЧИЛСЯ': 'SCREENSHOT FAILED', 'Копировать картинку': 'Copy picture', 'Сохранить как…': 'Save as…', 'Показать в папке': 'Show in folder', 'КАРТИНКА СКОПИРОВАНА В БУФЕР': 'PICTURE COPIED', 'ЭТУ КАРТИНКУ НЕЛЬЗЯ СКОПИРОВАТЬ': 'THIS PICTURE CANNOT BE COPIED', 'ФАЙЛ СОХРАНЁН': 'FILE SAVED', 'ИИ · AI': 'AI', 'ИИ-АССИСТЕНТ': 'AI ASSISTANT', 'ПРЕДПОЧТИТЕЛЬНЫЙ ИИ': 'PREFERRED AI', 'Чей значок и команда подключения показываются в программе. MCP-сервер один, работает с обоими': 'Whose mark and connection command the app shows. One MCP server works with both', 'Папка открыта для Claude': 'Folder shared with Claude', 'ВЫБЕРИТЕ ДВЕ ТЕМЫ ПОДРЯД — КОЛЁСИКО БУДЕТ ПЕРЕКЛЮЧАТЬ МЕЖДУ НИМИ': 'PICK TWO THEMES IN A ROW — THE WHEEL BUTTON WILL FLIP BETWEEN THEM', 'ЭТА НАГРАДА УЖЕ ВЫБРАНА · ЭТО ПОВТОР': 'REWARD ALREADY PICKED · THIS WAS A REPLAY', 'ДЕМО · НАГРАДА ОТКРОЕТСЯ С АЧИВКОЙ': 'DEMO · THE REWARD UNLOCKS WITH THE ACHIEVEMENT', '# ВЫ И ТАК ROOT': '# YOU ARE ROOT ALREADY', 'ЗАСТАВКА': 'SCREENSAVER', 'ASCII-скринсейвер при простое · награда': 'ASCII saver when idle · reward', 'пока ни одной — ищите пасхалки': 'none yet, look for easter eggs', 'В ЛИЧНЫЕ ЗАМЕТКИ HTML НЕ ВКЛАДЫВАЕТСЯ': 'HTML CANNOT BE ATTACHED TO PRIVATE NOTES', 'НЕ УДАЛОСЬ ВЛОЖИТЬ HTML': 'COULD NOT ATTACH THE HTML', 'HTML ВЛОЖЕН · КЛИК ПО КАРТОЧКЕ — ОТКРЫТЬ': 'HTML ATTACHED · CLICK THE CARD TO OPEN', 'HTML-ФАЙЛ НЕ НАЙДЕН': 'HTML FILE NOT FOUND', 'Повернуть': 'Rotate', 'Перезапустить': 'Restart', 'Показать файл в папке': 'Show the file in its folder', 'ДЕМО · НАГРАДА ОТКРОЕТСЯ ПРИ 999+ ЗАМЕТКАХ': 'DEMO · THE REWARD UNLOCKS AT 999+ NOTES', 'ВЫБРАТЬ НАГРАДУ': 'PICK A REWARD', 'Потяните, чтобы изменить размер': 'Drag to resize', 'Восстановить выбранные': 'Restore selected', 'Яркость волны': 'Wave strength', 'БЭКАП НАСТРОЕК': 'SETTINGS BACKUP', 'ЭКСПОРТ И ИМПОРТ': 'EXPORT AND IMPORT', 'Тема, язык, клавиши, мышь, вид, папки, ник и аватар — одним файлом .n0t3cfg. Заметки, пароли и почта в него не попадают.': 'Theme, language, keys, mouse, look, folders, nickname and avatar in one .n0t3cfg file. Notes, passwords and mail never go into it.', '⇩ ЭКСПОРТ': '⇩ EXPORT', '⇧ ИМПОРТ': '⇧ IMPORT', 'НАСТРОЙКИ СОХРАНЕНЫ В ФАЙЛ': 'SETTINGS SAVED TO A FILE', 'ЭТО НЕ ФАЙЛ НАСТРОЕК N0T3B00K': 'NOT A N0T3B00K SETTINGS FILE', 'НАСТРОЙКИ ЗАГРУЖЕНЫ': 'SETTINGS LOADED', 'Орфография включена · правый клик по слову — варианты': 'Spelling is on · right-click a word for suggestions', 'Орфография выключена': 'Spelling is off', 'Шрифт текста заметок': 'Note text font', 'Крупнее текст': 'Bigger text', 'Размер текста': 'Text size', 'Ширина строки': 'Line width', 'ШРИФТ ЗАМЕТОК': 'NOTE FONT', 'Проверять слова': 'Check words', 'Подчёркивать ошибки': 'Underline mistakes', 'НОРМА': 'NORMAL', 'ШИРОКО': 'WIDE',
    'АНИМАЦИЯ В МЕНЮ': 'MENU ANIMATION', 'Клик по самой анимации тоже переключает': 'Clicking the animation switches it too', 'ПОТОК': 'FLOW', 'СФЕРА': 'ORBIT', 'ЖИЗНЬ': 'LIFE', 'СИГНАЛ': 'SIGNAL', 'ВЫКЛ': 'OFF',
    'ГОРЯЧИЕ КЛАВИШИ': 'HOTKEYS', 'Клик по клавише — назначить новую. У действий доски: УДЕРЖ — работает, пока клавиша зажата; НАЖ — включается и ждёт клика.': 'Click a key to rebind it. Board actions: HOLD works while the key is held; PRESS turns on and waits for a click.',
    'СБРОСИТЬ ВСЕ КЛАВИШИ': 'RESET ALL KEYS', 'ЛИЧНЫЕ ЗАМЕТКИ': 'PRIVATE NOTES', 'СОСТОЯНИЕ': 'STATUS', 'ЗАДАТЬ ПАРОЛЬ': 'SET A PASSWORD', 'ЗАКРЫТЬ СЕЙЧАС': 'LOCK NOW', 'ОТКРЫТЬ': 'OPEN',
    'ЗАБЫЛИ ПАРОЛЬ?': 'FORGOT THE PASSWORD?', 'Ответьте на контрольный вопрос и задайте новый': 'Answer your security question and set a new one', 'Введите кодовую фразу и задайте новый': 'Enter your code phrase and set a new one',
    'ВОССТАНОВИТЬ': 'RECOVER', 'ПОИСК ПО ЛИЧНЫМ': 'SEARCH PRIVATE NOTES', 'Ctrl+K ищет и в них, когда они открыты паролем': 'Ctrl+K searches them too while they are unlocked',
    'iPHONE · ЧЕРЕЗ ВАШ GMAIL': 'iPHONE · THROUGH YOUR GMAIL', 'CLAUDE CODE': 'CLAUDE CODE', 'ДОСТУП CLAUDE': 'CLAUDE ACCESS', 'Только к заметкам с кнопкой CLAUDE в шапке': 'Only notes with the CLAUDE button on',
    'ПАПКИ': 'FOLDERS', 'ХРАНИЛИЩЕ': 'VAULT', 'КРЕСТИК ПРЯЧЕТ В ТРЕЙ': 'CLOSE HIDES TO TRAY', 'Программа остаётся в трее, хоткей быстрой заметки работает': 'The app stays in the tray, the quick note hotkey keeps working',
    'ВО ВЕСЬ ЭКРАН': 'FULL SCREEN', 'ПОВЕРХ ВСЕХ ОКОН': 'ALWAYS ON TOP', 'ПОМОЩЬ': 'HELP', 'ГАЙД ПО ФУНКЦИЯМ': 'FEATURE GUIDE', 'Короткий тур по модулям': 'A short tour of the modules', 'ПОКАЗАТЬ': 'SHOW',
    'АВТОМАТИЧЕСКИ КАЖДЫЕ 5 МИН': 'AUTOMATICALLY EVERY 5 MIN', 'СИНХРОНИЗИРОВАТЬ': 'SYNC NOW', 'ОТКЛЮЧИТЬ': 'DISCONNECT', 'ПОДКЛЮЧИТЬ': 'CONNECT', 'ГДЕ ВЗЯТЬ ПАРОЛЬ ↗': 'GET AN APP PASSWORD ↗',
    'ПАРОЛЬ ПРИЛОЖЕНИЯ · 16 БУКВ': 'APP PASSWORD · 16 LETTERS', 'ЕЩЁ НЕ БЫЛО': 'NOT YET', 'ОШИБКА': 'ERROR', 'iPHONE · ВСЁ СОВПАДАЕТ': 'iPHONE · ALL IN SYNC', 'iPHONE · СИНХРОНИЗАЦИЯ…': 'iPHONE · SYNCING…',
    'ОТКЛЮЧИТЬ iPHONE': 'DISCONNECT iPHONE', 'Пароль приложения будет удалён с этого компьютера. Заметки останутся и в программе, и на iPhone.': 'The app password will be removed from this computer. Notes stay both here and on the iPhone.',
    'ВВЕДИТЕ GMAIL И ПАРОЛЬ ПРИЛОЖЕНИЯ': 'ENTER YOUR GMAIL AND AN APP PASSWORD', 'WINDOWS НЕ ДАЁТ ЗАШИФРОВАТЬ ПАРОЛЬ': 'WINDOWS CANNOT ENCRYPT THE PASSWORD', 'НЕТ СВЯЗИ С IMAP.GMAIL.COM': 'NO CONNECTION TO IMAP.GMAIL.COM',
    'GMAIL НЕ ПРИНЯЛ ПАРОЛЬ. НУЖЕН «ПАРОЛЬ ПРИЛОЖЕНИЯ», А НЕ ОБЫЧНЫЙ ПАРОЛЬ': 'GMAIL REJECTED THE PASSWORD. USE AN “APP PASSWORD”, NOT YOUR NORMAL ONE', 'В GMAIL ВЫКЛЮЧЕН IMAP': 'IMAP IS OFF IN GMAIL',
    'IPHONE НЕ ПОДКЛЮЧЁН': 'IPHONE IS NOT CONNECTED', 'УЖЕ ИДЁТ': 'ALREADY RUNNING',
    // sidebar & list
    'ВСЕ ЗАМЕТКИ': 'ALL NOTES', 'ЗАКРЕПЛЁННЫЕ': 'PINNED', 'ДОСКИ': 'BOARDS', 'ДОСТУПНО CLAUDE': 'SHARED WITH CLAUDE', 'КОРЗИНА': 'TRASH', 'ЛИЧНЫЕ': 'PRIVATE', 'ЛИЧНЫЕ · ЗАШИФРОВАНО': 'PRIVATE · ENCRYPTED',
    'ЗАЩИЩЕНО': 'PROTECTED', 'СИСТЕМА': 'SYSTEM', 'Новая папка': 'New folder', 'Открыто': 'Unlocked', 'Под паролем': 'Password protected', 'Закрыть личные (Ctrl+Shift+L)': 'Lock private (Ctrl+Shift+L)',
    'ТАКАЯ ПАПКА УЖЕ ЕСТЬ': 'THAT FOLDER ALREADY EXISTS', 'Переименовать': 'Rename', 'Экспорт папки (.n0t3)': 'Export folder (.n0t3)', 'Удалить папку': 'Delete folder', 'УДАЛИТЬ ПАПКУ': 'DELETE FOLDER', 'УДАЛИТЬ ПАПКИ': 'DELETE FOLDERS',
    'ТЕКСТ + ДОСКА': 'TEXT + BOARD', 'Пустая заметка': 'Empty note', '◆ ЛИЧНОЕ': '◆ PRIVATE', 'КОРЗИНА ПУСТА': 'TRASH IS EMPTY', 'ЗДЕСЬ ПОКА ПУСТО': 'NOTHING HERE YET', 'ВЫБРАНО': 'SELECTED',
    'УДАЛИТЬ НАВСЕГДА': 'DELETE FOREVER', 'В ПАПКУ': 'TO FOLDER', 'В КОРЗИНУ': 'TO TRASH', 'Снять выделение (Esc)': 'Clear selection (Esc)', 'УДАЛИТЬ': 'DELETE', 'Без папки': 'No folder',
    'В папку…': 'Move to folder…', '[N0t3b00k] — экспорт выбранных': '[N0t3b00k] — export selected', 'Удалить навсегда': 'Delete forever', 'В корзину': 'Move to trash', 'Восстановить': 'Restore',
    'ОЧИСТИТЬ КОРЗИНУ': 'EMPTY TRASH', 'ОЧИСТИТЬ': 'EMPTY', 'Закрепить': 'Pin', 'Открепить': 'Unpin', 'Дублировать': 'Duplicate', 'Доступ Claude': 'Claude access', 'Сделать личной (пароль)': 'Make private (password)',
    'Убрать из личных': 'Remove from private', 'ЭКСПОРТ': 'EXPORT', '[N0t3b00k] — текст и доска': '[N0t3b00k] — text and board', 'Markdown': 'Markdown', 'HTML': 'HTML', 'ПАПКА': 'FOLDER',
    'ПЕРЕМЕЩЕНО В КОРЗИНУ': 'MOVED TO TRASH', 'НЕЧЕГО ЭКСПОРТИРОВАТЬ': 'NOTHING TO EXPORT', 'ОШИБКА ЭКСПОРТА': 'EXPORT FAILED', 'ЭКСПОРТИРОВАНО В .N0T3': 'EXPORTED TO .N0T3', 'ЭКСПОРТИРОВАНО': 'EXPORTED',
    'CLAUDE МОЖЕТ ЧИТАТЬ ЭТУ ЗАМЕТКУ': 'CLAUDE CAN READ THIS NOTE', 'ОТМЕЧЕНО. ВКЛЮЧИТЕ ДОСТУП CLAUDE В «ВИД»': 'MARKED. TURN ON CLAUDE ACCESS IN C0NF1G', 'ДОСТУП CLAUDE ЗАКРЫТ': 'CLAUDE ACCESS CLOSED',
    'ЛИЧНЫЕ ЗАМЕТКИ CLAUDE НЕ ВИДИТ': 'CLAUDE NEVER SEES PRIVATE NOTES', 'ЗАШИФРОВАНО · ЗАМЕТКА В «ЛИЧНЫХ»': 'ENCRYPTED · NOTE MOVED TO PRIVATE', 'ЗАМЕТКА БОЛЬШЕ НЕ ЛИЧНАЯ': 'NOTE IS NO LONGER PRIVATE',
    'ЛИЧНЫЕ ЗАМЕТКИ ЗАКРЫТЫ': 'PRIVATE NOTES LOCKED', '▫ БЕЗ ПАПКИ': '▫ NO FOLDER', 'НЕ УДАЛОСЬ СОХРАНИТЬ': 'COULD NOT SAVE',
    'НЕТ ПУНКТОВ: ДОБАВЬТЕ ЗАГОЛОВКИ ИЛИ СПИСКИ': 'NOTHING TO MAP: ADD HEADINGS OR LISTS', 'ИЗОБРАЖЕНИЕ СЛИШКОМ БОЛЬШОЕ': 'IMAGE IS TOO LARGE', 'НЕ УДАЛОСЬ ДОБАВИТЬ ИЗОБРАЖЕНИЕ': 'COULD NOT ADD THE IMAGE',
    'ВИДЕО: НЕ УДАЛОСЬ ПРОЧИТАТЬ ФАЙЛ': 'VIDEO: COULD NOT READ THE FILE', 'ВИДЕО СЛИШКОМ БОЛЬШОЕ (> 800 МБ)': 'VIDEO IS TOO LARGE (> 800 MB)', 'ФОРМАТ ВИДЕО: MP4, WEBM, MOV': 'VIDEO FORMATS: MP4, WEBM, MOV',
    'ИМПОРТИРОВАНО': 'IMPORTED', 'CLAUDE ДОБАВИЛ ЗАМЕТКУ': 'CLAUDE ADDED A NOTE', 'ОКНО ПОВЕРХ ВСЕХ ОКОН': 'WINDOW STAYS ON TOP', 'ОКНО В ОБЫЧНОМ РЕЖИМЕ': 'WINDOW IN NORMAL MODE', 'ОБЫЧНЫЙ РЕЖИМ': 'NORMAL MODE',
    'КЛАВИШИ СБРОШЕНЫ': 'KEYS RESET', 'ДЛЯ УДЕРЖАНИЯ ВЫБЕРИТЕ КЛАВИШУ БЕЗ CTRL/ALT': 'FOR HOLD MODE PICK A KEY WITHOUT CTRL/ALT', 'ГЛОБАЛЬНОЙ КЛАВИШЕ НУЖЕН CTRL ИЛИ ALT': 'A GLOBAL KEY NEEDS CTRL OR ALT',
    'ХОТКЕЙ БЫСТРОЙ ЗАМЕТКИ ЗАНЯТ ДРУГОЙ ПРОГРАММОЙ': 'THE QUICK NOTE HOTKEY IS TAKEN BY ANOTHER APP', 'ССЫЛКА': 'LINK', 'OK': 'OK',
    // editor
    'Заголовок 1': 'Heading 1', 'Заголовок 2': 'Heading 2', 'Заголовок 3': 'Heading 3', 'Жирный (Ctrl+B)': 'Bold (Ctrl+B)', 'Курсив (Ctrl+I)': 'Italic (Ctrl+I)', 'Подчёркнутый (Ctrl+U)': 'Underline (Ctrl+U)',
    'Зачёркнутый': 'Strikethrough', 'Выделить маркером': 'Highlight', 'Список с точками (* и пробел)': 'Bulleted list (* and space)', 'Список с дефисами (- и пробел)': 'Dashed list (- and space)',
    'Нумерованный список': 'Numbered list', 'Чек-лист': 'Checklist', 'Цитата': 'Quote', 'Блок кода': 'Code block', 'Выноска': 'Callout', 'Сворачиваемый блок': 'Toggle block', 'Таблица': 'Table',
    'Разделитель': 'Divider', 'Ссылка': 'Link', 'Очистить формат': 'Clear formatting', 'Превратить заголовки и списки в схему на доске (Ctrl+Shift+B)': 'Turn headings and lists into a diagram on the board (Ctrl+Shift+B)', 'СХЕМА': 'DIAGRAM',
    'ВЫРЕЗАТЬ': 'CUT', 'КОПИРОВАТЬ': 'COPY', 'ВСТАВИТЬ': 'PASTE', 'ВСЁ': 'ALL', 'БЛОКИ': 'BLOCKS', 'обычный абзац': 'plain paragraph', 'Список · точки': 'List · bullets', 'Список — дефисы': 'List — dashes',
    'Нумерованный': 'Numbered', 'Код': 'Code', 'Свернуть': 'Toggle', 'Дата': 'Date', 'сегодня': 'today', '= ФОРМУЛА: СУММ(A1:A3), A1*2, ЕСЛИ(…)': '= FORMULA: SUM(A1:A3), A1*2, IF(…)',
    // board
    'Цвет': 'Colour', 'По левому краю': 'Align left', 'По центру': 'Centre', 'По правому краю': 'Align right', 'Сверху': 'Top', 'По середине': 'Middle', 'Снизу': 'Bottom', 'Меньше текст': 'Smaller text',
    'Больше текст': 'Larger text', 'На передний план': 'Bring to front', 'На задний план': 'Send to back', 'Дублировать (Ctrl+D)': 'Duplicate (Ctrl+D)', 'Удалить (Del)': 'Delete (Del)', 'Звук вкл / выкл': 'Sound on / off',
    // lock
    'Клик — скопировать': 'Click — copy', 'Показать / скрыть ввод (F2)': 'Show / hide input (F2)', '◌ СКРЫТО': '◌ HIDDEN', '◉ ВИДНО': '◉ VISIBLE', 'ФРАЗА СКОПИРОВАНА В БУФЕР': 'PHRASE COPIED TO CLIPBOARD',
    '! ПРИДУМАЙТЕ ПАРОЛЬ ОТ ЛИЧНЫХ ЗАМЕТОК. МИНИМУМ 4 СИМВОЛА.': '! CHOOSE A PASSWORD FOR PRIVATE NOTES. AT LEAST 4 CHARACTERS.', '! ПОВТОРИТЕ ПАРОЛЬ.': '! REPEAT THE PASSWORD.',
    '! КОДОВАЯ ФРАЗА СБРАСЫВАЕТ ЗАБЫТЫЙ ПАРОЛЬ. 2–5 СЛОВ, ЗАПИШИТЕ НА БУМАГЕ. TAB — ПРИДУМАТЬ ЗА ВАС.': '! THE CODE PHRASE RESETS A FORGOTTEN PASSWORD. 2–5 WORDS, WRITE IT DOWN. TAB — MAKE ONE UP FOR YOU.',
    '! ПОВТОРИТЕ ФРАЗУ. РЕГИСТР И ЗНАКИ НЕ ВАЖНЫ.': '! REPEAT THE PHRASE. CASE AND PUNCTUATION DO NOT MATTER.', '! ВВЕДИТЕ КОДОВУЮ ФРАЗУ — ПОСЛЕ НЕЁ ЗАДАДИТЕ НОВЫЙ ПАРОЛЬ. ЗАМЕТКИ НЕ ПОСТРАДАЮТ.': '! ENTER THE CODE PHRASE, THEN SET A NEW PASSWORD. YOUR NOTES ARE SAFE.',
    '! КАК ВОССТАНОВИТЬ ПАРОЛЬ, ЕСЛИ ЗАБУДЕТЕ? НАЖМИТЕ 1 ИЛИ 2.': '! HOW DO YOU WANT TO RECOVER A FORGOTTEN PASSWORD? PRESS 1 OR 2.', '! ВЫБЕРИТЕ ВОПРОС: ЦИФРА ИЛИ ↑↓ И ENTER.': '! PICK A QUESTION: A DIGIT OR ↑↓ AND ENTER.',
    '! ПОВТОРИТЕ ОТВЕТ. РЕГИСТР И ЗНАКИ НЕ ВАЖНЫ.': '! REPEAT THE ANSWER. CASE AND PUNCTUATION DO NOT MATTER.', 'F2 — ПОКАЗАТЬ ВВОД · ESC — ВЫЙТИ': 'F2 — SHOW INPUT · ESC — EXIT',
    'выбор сохраняется вместе с паролем': 'the choice is stored with the password', 'НУЖНО ХОТЯ БЫ 4 СИМВОЛА': 'AT LEAST 4 CHARACTERS', 'ПАРОЛИ НЕ СОВПАЛИ — ЗАНОВО': 'PASSWORDS DO NOT MATCH — AGAIN',
    'НОВЫЙ ПАРОЛЬ ЗАДАН · ЗАМЕТКИ ОТКРЫТЫ': 'NEW PASSWORD SET · NOTES UNLOCKED', 'НЕ УДАЛОСЬ СБРОСИТЬ ПАРОЛЬ': 'COULD NOT RESET THE PASSWORD', 'ОТВЕТ СЛИШКОМ КОРОТКИЙ — ХОТЯ БЫ 3 БУКВЫ': 'ANSWER TOO SHORT — AT LEAST 3 LETTERS',
    'ФРАЗА СЛИШКОМ КОРОТКАЯ — ХОТЯ БЫ 8 БУКВ': 'PHRASE TOO SHORT — AT LEAST 8 LETTERS', 'ОТВЕТЫ НЕ СОВПАЛИ — ЗАНОВО': 'ANSWERS DO NOT MATCH — AGAIN', 'ФРАЗЫ НЕ СОВПАЛИ — ЗАНОВО': 'PHRASES DO NOT MATCH — AGAIN',
    'ПАРОЛЬ И КОДОВАЯ ФРАЗА СОХРАНЕНЫ': 'PASSWORD AND RECOVERY SAVED', 'НЕ УДАЛОСЬ СОЗДАТЬ ХРАНИЛИЩЕ': 'COULD NOT CREATE THE VAULT', 'КОДОВАЯ ФРАЗА ДОБАВЛЕНА': 'RECOVERY ADDED', 'НЕ УДАЛОСЬ ДОБАВИТЬ ФРАЗУ': 'COULD NOT ADD RECOVERY',
    'НЕВЕРНЫЙ ПАРОЛЬ': 'WRONG PASSWORD', 'НЕВЕРНЫЙ ПАРОЛЬ · TAB — ВОССТАНОВИТЬ': 'WRONG PASSWORD · TAB — RECOVER', 'ОТВЕТ НЕ ПОДОШЁЛ': 'WRONG ANSWER', 'КОДОВАЯ ФРАЗА НЕ ПОДОШЛА': 'WRONG CODE PHRASE', 'ДОСТУП ОТКРЫТ': 'ACCESS OPEN',
    // guide / greeting
    '← → ЛИСТАТЬ · ENTER ДАЛЕЕ · ESC ПРОПУСТИТЬ': '← → BROWSE · ENTER NEXT · ESC SKIP', 'ДАЛЕЕ →': 'NEXT →', 'ВОЙТИ →': 'ENTER →', 'ДОБРО ПОЖАЛОВАТЬ В ХАБ, ОПЕРАТОР.': 'WELCOME TO THE HUB, OPERATOR.',
    'ГАЙД ВСЕГДА В «C0NF1G → О ПРОГРАММЕ»': 'THE GUIDE LIVES IN “C0NF1G → ABOUT”',
    // formulas / misc
    'НЕТ': 'NO', 'ДА': 'YES', 'Очистить корзину': 'Empty trash', 'УВЕДОМЛЕНИЯ': 'NOTIFICATIONS', 'СТИЛЬ УВЕДОМЛЕНИЙ': 'NOTIFICATION STYLE', 'Клик — сразу покажет пример': 'Click to see an example', 'КОЛЬЦА': 'RINGS', 'РАМКА': 'FRAME', 'ТЕРМИНАЛ': 'TERMINAL', 'РАСТР': 'RASTER', 'ПРИМЕР УВЕДОМЛЕНИЯ': 'SAMPLE NOTIFICATION', 'При входе в Windows программа тихо стартует в трее: окно откроется по клику на значок': 'On Windows sign-in the app starts quietly in the tray; click the icon to open the window', 'ОРФОГРАФИЯ': 'SPELLING', 'Проверка слов в тексте заметок (словари Windows)': 'Check words in note text (Windows dictionaries)', 'ПОДЧЁРКИВАНИЯ': 'UNDERLINES', 'Тонкая волна под словами с ошибкой; правый клик — варианты': 'A thin wave under misspelled words; right click for suggestions', 'нет вариантов': 'no suggestions', '+ В СЛОВАРЬ': '+ ADD TO DICTIONARY', 'Больше не подчёркивать это слово': 'Stop underlining this word', 'Жёлтый': 'Yellow', 'Зелёный': 'Green', 'Синий': 'Blue', 'Розовый': 'Pink', 'Оранжевый': 'Orange', 'Кислотный': 'Acid', 'Убрать маркер': 'Remove highlight', 'Скрыть / показать боковые панели (Ctrl+\\)': 'Hide / show side panels (Ctrl+\\)', 'C0NF1G (Ctrl+,)': 'C0NF1G (Ctrl+,)', 'Потяните, чтобы изменить ширину · двойной клик — сброс': 'Drag to resize · double click to reset', 'Настройки C0NF1G': 'C0NF1G settings', 'ДОСТУП CLAUDE ВЫКЛЮЧЕН · C0NF1G → CLAUDE': 'CLAUDE ACCESS IS OFF · C0NF1G → CLAUDE', 'CLAUDE НЕ ПОДКЛЮЧЁН · ЗАПУСТИТЕ CLAUDE CODE С MCP N0T3B00K': 'CLAUDE IS NOT CONNECTED · START CLAUDE CODE WITH THE N0T3B00K MCP',
    'ЗАМЕТКА ОТКРЫТА ЧЕРЕЗ ПАПКУ · ЗАКРОЙТЕ ПАПКУ В МЕНЮ': 'SHARED THROUGH ITS FOLDER · UNSHARE THE FOLDER IN ITS MENU', 'Закрыть папку для Claude': 'Unshare folder from Claude', 'Открыть папку для Claude': 'Share folder with Claude', 'Открыта для Claude': 'Shared with Claude', 'Claude': 'Claude', 'АВТОЗАПУСК С WINDOWS': 'START WITH WINDOWS', 'Открывать [N0t3b00k] при входе в Windows': 'Open [N0t3b00k] when you sign in to Windows', 'ЗАПУСКАТЬ В ТРЕЕ': 'START IN THE TRAY', 'Без окна: только значок в трее и хоткей быстрой заметки': 'No window: just the tray icon and the quick note hotkey', 'АВТОЗАПУСК ВКЛЮЧЁН': 'AUTOSTART ON', 'АВТОЗАПУСК ВЫКЛЮЧЕН': 'AUTOSTART OFF', 'АВТО: ДЕНЬ И НОЧЬ': 'AUTO: DAY AND NIGHT', 'Тема сама меняется по времени': 'The theme switches by itself on a schedule', '☀ ДЕНЬ С': '☀ DAY FROM', '☾ НОЧЬ С': '☾ NIGHT FROM', 'Тема': 'Theme', '☾ НОЧНАЯ ТЕМА': '☾ NIGHT THEME', '☀ ДНЕВНАЯ ТЕМА': '☀ DAY THEME', 'V1.2 · ЛОКАЛЬНЫЙ БЛОКНОТ С ДОСКОЙ': 'V1.2 · A LOCAL NOTEBOOK WITH A BOARD',
    'N3TW0RK · СЕТЬ С КОЛЛЕГАМИ': 'N3TW0RK · TEAM NETWORK', 'ОБЩИЕ ПАПКИ': 'SHARED FOLDERS', 'Скоро: приглашайте коллег по нику и делите с ними папки и доски. Аккаунт и ник уже готовы.': 'Soon: invite teammates by nickname and share folders and boards with them. Your account and nickname are ready.',
    'ВАШ ПОЗЫВНОЙ': 'YOUR CALLSIGN', 'ИЗМЕНИТЬ': 'CHANGE', 'ИНТЕРФЕЙС': 'INTERFACE', 'Ваши заметки не переводятся': 'Your notes are never translated', 'Ещё быстрее — значок в шапке окна': 'Faster: the icon in the title bar',
    'ШРИФТ': 'FONT', 'Только для текста заметок': 'For note text only', 'Словари Windows · правый клик по слову — варианты': 'Windows dictionaries · right-click a word for suggestions', 'Волна под словами с ошибкой': 'A wave under misspelled words',
    'ЭФФЕКТЫ': 'EFFECTS', 'Выбор сразу покажет пример': 'Picking one shows an example', 'ПОДКЛЮЧИТЬ MCP': 'CONNECT MCP', '⧉ КОПИРОВАТЬ': '⧉ COPY', 'MCP СКОПИРОВАН · ВСТАВЬТЕ В ЧАТ С CLAUDE': 'MCP COPIED · PASTE IT INTO A CHAT WITH CLAUDE',
    'СМЕНИТЬ ПАРОЛЬ': 'CHANGE PASSWORD', 'Старый пароль или ответ на контрольный вопрос': 'Old password or the security answer', 'Старый пароль или кодовая фраза': 'Old password or the code phrase', 'СМЕНИТЬ': 'CHANGE', 'ПАРОЛЬ ИЗМЕНЁН': 'PASSWORD CHANGED',
    '! СТАРЫЙ ПАРОЛЬ ИЛИ КОДОВАЯ ФРАЗА.': '! OLD PASSWORD OR CODE PHRASE.', 'НОВЫЙ ПАРОЛЬ ЗАДАН': 'NEW PASSWORD SET', 'НЕ УДАЛОСЬ СМЕНИТЬ ПАРОЛЬ': 'COULD NOT CHANGE THE PASSWORD', 'НЕ ПОДОШЛО: НИ ПАРОЛЬ, НИ ФРАЗА': 'NO MATCH: NEITHER PASSWORD NOR PHRASE',
    'МЫШЬ НА ДОСКЕ': 'MOUSE ON THE BOARD', 'УЗКО': 'NARROW', 'НОРМА': 'NORMAL', 'ШИРОКО': 'WIDE', 'Ссылка на заметку': 'Link to a note', 'ССЫЛКА НА ЗАМЕТКУ': 'LINK TO A NOTE', 'Копировать ссылку на заметку': 'Copy link to note', 'ССЫЛКА СКОПИРОВАНА · ВСТАВЬТЕ В ДРУГУЮ ЗАМЕТКУ': 'LINK COPIED · PASTE IT INTO ANOTHER NOTE', 'ЗАМЕТКА ПОД ПАРОЛЕМ': 'THE NOTE IS LOCKED', 'ЗАМЕТКА НЕ НАЙДЕНА': 'NOTE NOT FOUND', 'ЗАМЕТКА В КОРЗИНЕ': 'THE NOTE IS IN THE TRASH', 'Узкое окно: список заметок': 'Narrow window: note list', 'Узкое окно: папки': 'Narrow window: folders', 'Копировать для Notion': 'Copy for Notion', 'СКОПИРОВАНО ДЛЯ NOTION · ВСТАВЬТЕ CTRL+V': 'COPIED FOR NOTION · PASTE WITH CTRL+V', 'Слева, текст обтекает': 'Left, text wraps around', 'Справа, текст обтекает': 'Right, text wraps around', 'СРЕДНЯЯ КНОПКА': 'MIDDLE BUTTON', 'Зажать и вести — двигать доску, как с пробелом': 'Hold and drag to move the board, like with Space', 'БОКОВАЯ «НАЗАД»': 'SIDE “BACK”', 'Нижняя кнопка под большим пальцем': 'The lower thumb button',
    'БОКОВАЯ «ВПЕРЁД»': 'SIDE “FORWARD”', 'Верхняя кнопка под большим пальцем': 'The upper thumb button', 'ГОРИЗОНТАЛЬНОЕ КОЛЕСО': 'HORIZONTAL WHEEL', 'Колесо под большим пальцем (MX Master) или Shift + колесо': 'The thumb wheel (MX Master) or Shift + wheel',
    'ДВИГАТЬ ДОСКУ': 'MOVE THE BOARD', 'ОТМЕНИТЬ': 'UNDO', 'ПОВТОРИТЬ': 'REDO', 'ПОКАЗАТЬ ВСЁ': 'SHOW ALL', 'ПРИБЛИЗИТЬ': 'ZOOM IN', 'ОТДАЛИТЬ': 'ZOOM OUT', 'РУКА ВКЛ / ВЫКЛ': 'HAND ON / OFF', 'ПАУЗА ВИДЕО': 'PAUSE VIDEOS', 'МАСШТАБ': 'ZOOM', 'НИЧЕГО': 'NOTHING',
    'ОБНОВЛЕНИЯ': 'UPDATES', 'ПРОВЕРЯТЬ РАЗ В ДЕНЬ': 'CHECK ONCE A DAY', 'Программа спрашивает у GitHub номер последней версии. Больше ничего не отправляет': 'The app asks GitHub for the latest version number. It sends nothing else', 'Её нужно скачать целиком: откроется страница на GitHub': 'This one has to be downloaded whole: its GitHub page will open', 'Скачается и перезапустит программу. Заметки не трогает': 'Downloads and restarts the app. Your notes are left alone', 'ОБНОВИТЬ': 'UPDATE', 'ПРОВЕРИТЬ': 'CHECK', 'Готово, перезапускаюсь': 'Done, restarting', 'Новее пока нет': 'Nothing newer yet', 'GitHub не ответил, попробуйте позже': 'GitHub did not answer, try later', 'Эта копия обновляется вручную': 'This copy is updated by hand', 'Спрашиваю у GitHub': 'Asking GitHub', 'Вышла новая версия': 'A new version is out', 'ОБНОВИТЬ НЕ ВЫШЛО · ПРОГРАММА ОСТАЛАСЬ ПРЕЖНЕЙ': 'UPDATE FAILED · THE APP IS UNCHANGED',
  };
  // ---------- phrases with variable parts: {} = any text ----------
  const P = [
    ['ВЫШЛА ВЕРСИЯ {}', 'VERSION {} IS OUT'], ['ВЕРСИЯ {}', 'VERSION {}'],
    ['ИМПОРТИРОВАНО: {}', 'IMPORTED: {}'], ['В КОРЗИНУ: {}', 'MOVED TO TRASH: {}'], ['ВОССТАНОВЛЕНО: {}', 'RESTORED: {}'], ['ВЫБРАНО: {}', 'SELECTED: {}'],
    ['ПЕРЕНЕСЕНО: {} → {}', 'MOVED: {} → {}'], ['ПАПКА ДЛЯ {} ЗАМЕТ.', 'FOLDER FOR {} NOTES'], ['Заметок: {}. Их нельзя будет восстановить.', 'Notes: {}. They cannot be restored.'],
    ['«{}» нельзя будет восстановить.', '“{}” cannot be restored.'], ['Удалить выбранные папки ({})', 'Delete selected folders ({})'], ['{} — заметки останутся без папки.', '{} — the notes stay, without a folder.'],
    ['Папка «{}» будет удалена, заметки останутся без папки.', 'Folder “{}” will be deleted, its notes stay without a folder.'],
    ['ЭКСПОРТИРОВАНО ЗАМЕТОК: {}', 'EXPORTED NOTES: {}'], ['{} ЭЛ.', '{} ITEMS'], ['{} СЛ. · {} ЗН.', '{} WORDS · {} CHARS'], ['ТЕКСТ + ДОСКА · {} ЭЛ.{}', 'TEXT + BOARD · {} ITEMS{}'], ['ДОСКА · {} ЭЛ.{}', 'BOARD · {} ITEMS{}'],
    ['НА ДОСКЕ: {} УЗЛОВ', 'ON THE BOARD: {} NODES'], ['CLAUDE ДОБАВИЛ ЗАМЕТОК: {}', 'CLAUDE ADDED NOTES: {}'], ['CLAUDE ОБНОВИЛ: {}', 'CLAUDE UPDATED: {}'], ['CLAUDE СОЗДАЛ: {}', 'CLAUDE CREATED: {}'],
    ['ВО ВЕСЬ ЭКРАН · {} ИЛИ ESC — ВЫЙТИ', 'FULL SCREEN · {} OR ESC — EXIT'], ['НАЖМИТЕ КЛАВИШУ · {}', 'PRESS A KEY · {}'], ['{} БЫЛА У «{}» — ПОМЕНЯЛИ МЕСТАМИ', '{} WAS USED BY “{}” — SWAPPED'],
    ['{} · {} шт. Шифрование AES-256, ключ — ваш пароль.', '{} · {}. AES-256 encryption, the key is your password.'], ['Из любой программы: {}', 'From any app: {}'],
    ['Только заметка: {} · панели: {}', 'The note only: {} · panels: {}'], ['ПАПКА «{}» · {} ЗАМЕТ. · СИНХР.: {}', 'FOLDER “{}” · {} NOTES · SYNCED: {}'],
    ['iPHONE ⇅ +{} НОВЫХ · {} ОБНОВЛ. · {} ОТПРАВЛ.{}', 'iPHONE ⇅ +{} NEW · {} UPDATED · {} SENT{}'], ['iPHONE ПОДКЛЮЧЁН · ЯЩИК {}', 'iPHONE CONNECTED · MAILBOX {}'], ['iPHONE: {}', 'iPHONE: {}'],
    ['БЫСТРАЯ ЗАМЕТКА → {}', 'QUICK NOTE → {}'], ['Скрыть / показать панели ({}) · во весь экран — {}', 'Hide / show panels ({}) · full screen — {}'], ['Поиск по всем заметкам ({})', 'Search all notes ({})'],
    ['ГАЙД: {}', 'GUIDE: {}'], ['КОРЗИНА · {}', 'TRASH · {}'], ['КОРЗИНА ОЧИЩЕНА · {}', 'TRASH EMPTIED · {}'], ['ПАПКА «{}» ЗАКРЫТА ДЛЯ CLAUDE', 'FOLDER “{}” UNSHARED FROM CLAUDE'], ['CLAUDE ВИДИТ ПАПКУ «{}»', 'CLAUDE CAN SEE FOLDER “{}”'], ['{} — ОТВЕТЬТЕ, ПОТОМ ЗАДАДИТЕ НОВЫЙ ПАРОЛЬ. ЗАМЕТКИ НЕ ПОСТРАДАЮТ.', '{} — ANSWER, THEN SET A NEW PASSWORD. YOUR NOTES ARE SAFE.'],
    ['{} — ОТВЕТ ЗАПОМНИТЕ, ОН СБРОСИТ ПАРОЛЬ.', '{} — REMEMBER THE ANSWER, IT RESETS THE PASSWORD.'],
    ['TAB — ЗАБЫЛИ ПАРОЛЬ? ВОССТАНОВИТЬ ПО КОНТРОЛЬНОМУ ВОПРОСУ · F2 — ПОКАЗАТЬ ВВОД · ESC — ВЫЙТИ', 'TAB — FORGOT IT? RECOVER WITH YOUR SECURITY QUESTION · F2 — SHOW INPUT · ESC — EXIT'],
    ['TAB — ЗАБЫЛИ ПАРОЛЬ? ВОССТАНОВИТЬ ПО КОДОВОЙ ФРАЗЕ · F2 — ПОКАЗАТЬ ВВОД · ESC — ВЫЙТИ', 'TAB — FORGOT IT? RECOVER WITH YOUR CODE PHRASE · F2 — SHOW INPUT · ESC — EXIT'],
    ['! ВАША ФРАЗА:', '! YOUR PHRASE:'], ['— ЗАПИШИТЕ ИЛИ СКОПИРУЙТЕ И НАЖМИТЕ ENTER.', '— WRITE IT DOWN OR COPY IT, THEN PRESS ENTER.'],
    ['{} конфликты', '{} conflicts'], ['НАГРАДА: {}', 'REWARD: {}'], ['ПОВРЕЖДЁННЫХ ФАЙЛОВ ЗАМЕТОК: {} · ОНИ ОСТАЛИСЬ НА ДИСКЕ', 'DAMAGED NOTE FILES: {} · THEY STAY ON THE DISK'], ['CTA → {}', 'CTA → {}'], ['СКРИНШОТ {} → {}', 'SCREENSHOT {} → {}'], ['{} ПРОСИТ ДОСТУП К ЛИЧНЫМ ЗАМЕТКАМ', '{} ASKS FOR YOUR PRIVATE NOTES'], ['{}: ДОСТУП К ЛИЧНЫМ НА 15 МИН', '{}: PRIVATE ACCESS FOR 15 MIN'], ['ИИ: {}', 'AI: {}'], ['ТЕМА: {}', 'THEME: {}'], ['ДОСТУП {}', '{} ACCESS'], ['Только к заметкам с кнопкой {} в шапке и к открытым папкам', 'Only notes with the {} button in their header and shared folders'], ['V{} · ЛОКАЛЬНЫЙ БЛОКНОТ С ДОСКОЙ', 'V{} · A LOCAL NOTEBOOK WITH A BOARD'], ['! СТАРЫЙ ПАРОЛЬ ИЛИ ОТВЕТ НА ВОПРОС «{}».', '! OLD PASSWORD OR THE ANSWER TO “{}”.'], ['ОТКРЫТЫ ДО ЗАКРЫТИЯ ИЛИ ПЕРЕЗАПУСКА · {}', 'UNLOCKED UNTIL LOCKED OR RESTART · {}'],
  ];
  const STATES = { 'ПАРОЛЬ ЕЩЁ НЕ ЗАДАН': 'NO PASSWORD YET', 'ОТКРЫТЫ ДО ЗАКРЫТИЯ ИЛИ ПЕРЕЗАПУСКА': 'UNLOCKED UNTIL LOCKED OR RESTART', 'ЗАКРЫТЫ': 'LOCKED' };
  Object.assign(D, STATES);
  const esc = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const PATTERNS = P.map(([ru, en]) => [new RegExp('^' + esc(ru).replace(/\\?\{\\?\}|\{\}/g, '([\\s\\S]*?)') + '$'), en]);
  // fix the regex built above: escaped braces
  for (const p of PATTERNS) p[0] = new RegExp(p[0].source.replace(/\\\{\\\}/g, '([\\s\\S]*?)'));
  const CYR = /[А-Яа-яЁё]/;
  const SKIP = '#ed, #title, .ni-title, .ni-snip, .ni-tags .ghost, .bi-text, .fr-title, .fr-snip, .fr-tags .ghost, .nav-item[data-type="folder"] .nav-name, #note-folder, #world, .q-folder span, .acc-id input, .me-nick, [data-noi18n], .lk-copy, .hub-user';

  /** Translates one interface string (exact phrase, then patterns, recursively for parts). */
  function t(s) {
    if (lang !== 'en' || !s || !CYR.test(s)) return s;
    const lead = /^\s*/.exec(s)[0], trail = /\s*$/.exec(s)[0], k = s.trim();
    if (D[k] !== undefined) return lead + D[k] + trail;
    for (const [re, en] of PATTERNS) {
      const m = re.exec(k);
      if (m) { let i = 1; return lead + en.replace(/\{\}/g, () => t(m[i++] || '')) + trail; }
    }
    return s;
  }
  const origText = new WeakMap(), origAttr = new WeakMap();
  const skipped = (el) => !!(el && el.closest && el.closest(SKIP));
  function doText(node) {
    const v = node.nodeValue;
    if (!v || !CYR.test(v) || skipped(node.parentElement)) return;
    const tr = t(v);
    if (tr !== v) { origText.set(node, v); node.nodeValue = tr; }
  }
  function doAttrs(el) {
    if (skipped(el)) return;
    for (const a of ['title', 'placeholder', 'aria-label']) {
      const v = el.getAttribute(a);
      if (!v || !CYR.test(v)) continue;
      const tr = t(v);
      if (tr !== v) { const o = origAttr.get(el) || {}; o[a] = v; origAttr.set(el, o); el.setAttribute(a, tr); }
    }
  }
  function walk(root) {
    if (lang !== 'en' || !root) return;
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) doAttrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function restore(root) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n.nodeType === 3 && origText.has(n)) { n.nodeValue = origText.get(n); origText.delete(n); }
      else if (n.nodeType === 1 && origAttr.has(n)) { for (const [a, v] of Object.entries(origAttr.get(n))) n.setAttribute(a, v); origAttr.delete(n); }
    }
  }
  let mo = null;
  function observe() {
    if (mo) return;
    mo = new MutationObserver((list) => {
      if (lang !== 'en') return;
      for (const m of list) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
        else for (const n of m.addedNodes) walk(n);
      }
    });
    mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
  }
  function set(l) {
    const was = lang;
    lang = l === 'en' ? 'en' : 'ru';
    document.documentElement.lang = lang;
    document.body && document.body.classList.toggle('lang-en', lang === 'en');
    if (lang === 'en') walk(document.body); else if (was === 'en') restore(document.body);
    observe();
  }
  /** Pick between two inline variants. */
  const L = (ru, en) => (lang === 'en' ? en : ru);
  return { t, set, L, walk, get lang() { return lang; } };
})();
