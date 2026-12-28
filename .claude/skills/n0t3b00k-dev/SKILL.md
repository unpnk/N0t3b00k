---
name: n0t3b00k-dev
description: How to develop, test and build [N0t3b00k] (Electron notebook with a board, hacker / ASCII style, MCP server for Claude Code and Codex). Use for any change to this project — features, bug fixes, "Правки N" edit lists from the user's notes, tests, builds, releases.
---

# [N0t3b00k] — development skill

Electron 45 notebook with an infinite board. System name `N0t3b00k`, shown as `[N0t3b00k]`, credit "UNPNK × CLAUDE CODE".
UI language: Russian first, full English via `src/js/i18n.js`. Style: hackercore / ASCII, pixel icons, monospace, no glitch effects on icons.

## Setup and daily loop

```powershell
powershell -ExecutionPolicy Bypass -File tools\setup.ps1     # first time: portable Node v24 + npm ci, caches in .tools\
N0t3b00k.cmd                                                  # run from source (console with logs)
.tools\node\node.exe tests\all.js                             # everything in parallel (--quick, --exe <path>)
.tools\node\node.exe tests\run.js                             # import/export, also prepares files for UI tests
.tools\node\node.exe tests\mcp.js                             # MCP server
.tools\node\node.exe tests\logic.js                           # formulas, iPhone sync planner
.tools\node\node.exe tests\ui.js selftest.js v14.js v15.js v16.js v17.js v18.js en-first.js upgrade.js perf.js formats.js fuzz.js load.js
.tools\node\node.exe tests\ui.js persist1.js persist2.js --keep
.tools\node\node.exe tools\build.js --out F:\N0t3b00k        # portable exe; keeps vault/.appdata already in the target
.tools\node\node.exe tests\ui.js selftest.js v17.js --exe F:\N0t3b00k\N0t3b00k.exe
python tools\make_avatars.py                                  # avatars → src/js/avatar-data.js (Pillow), preview in .tools/tmp
python tools\make_logo.py assets\logo-src.png                 # logo + icon
```

Syntax check after edits: `for f in main.js preload.js mcp/server.js src/js/*.js; do .tools/node/node.exe --check $f; done`.

## Code map

- `main.js` — window, tray, global quick-note hotkey, IPC, storage, private-note encryption (lock.json v2: DEK wrapped by password and by phrase/answer, scrypt N=2^15, AES-256-GCM), `nb://` protocol (Range for video, HTML attachments with playable stubs), export `.n0t3`, watcher of external edits, MCP heartbeat, **bridge for private notes** (named pipe, token in `vault/claude/.bridge.json`), self-test runner (`runSelftest`).
- `preload.js` — the only API the page gets (`window.nb`), event whitelist `EVENTS`.
- `src/js/app.js` — app shell: state `S`, sidebar, list, settings C0NF1G (tabs, `cfgRow`, `cfgSwitch` bit toggles, `segHtml`, `ddHtml` dropdowns), toasts (PING/DEDSEC/SHELL/DITHER/MORSE), themes (+ secret ones), achievements wiring, HTML viewer, screenshot tool, AI choice (Claude / Codex), Notion copy, narrow-window mode.
- `src/js/editor.js` (text, slash menu, `[[` note links, image bar + grip, spelling menu), `board.js` (canvas, view, keys by zone, mouse bindings), `achieve.js` (10 achievements, rewards, trophy room), `ascii.js` (menu animations incl. secret ones), `lock.js` (password screen flows), `hub.js` (first run, ape easter egg), `i18n.js`, `search.js`, `formula.js`, `shared.js` (Markdown, board compact format, `applyOps` — shared with MCP), `util.js` (sanitize, htmlToMd).
- `mcp/server.js` — MCP for Claude Code and Codex (13 tools: list, read with paging and short `assets/` paths, search, folders, create, write_text, board with `+ image "path"`, board_outline, note actions, export, import, html, private via the app bridge).
- `tests/ui.js` — runs a scenario inside the real app: each step returns `{ shot, wait, size:[w,h], bridge:{op,args}, files, quick, external, metric, done }`; optional `<name>.prep.js` fills the throwaway vault.

## Board and search (1.5)

- `sw` = line width in world units, set by hand (− / + in the selection bar). Automatic growth of lines and text when zoomed out was tried in 1.5.0 and removed at the user's request (big text grew to unreal sizes): do not bring it back.
- Group scale, align and distribute: `scaleItems`, `arrange`; arrows bound to items are left out (`loose`), they follow by themselves.
- `NBShared.healNote / healSettings / healBoard` run on everything read from disk; a repaired note keeps its original as `note.json.damaged`.
- `src/js/notefind.js` paints matches with CSS highlights and never changes the note.
- `body.away` = another program is in front: decorative animation stops (background CPU 12 % → under 1 % of a core).
- Tests: `--size 1920x1080` (wider than the monitor is fine), `--slot N` for parallel runs. The clipboard is shared, so clipboard scenarios run one after another. `fuzz.js` prints the seed and the last actions of a failure.

## Conventions

- Every new Russian UI string needs an English entry in `i18n.js`: exact phrases in `D`, phrases with variable parts in `P` (`{}`). `en-first.js` and `selftest.js` fail on any Russian left in the English UI. Anchor additions on an existing key; do not anchor on indentation (strings sit mid-line — a silent miss happened before).
- Big patches were done with small Python scripts in the session scratchpad (`patch(file, [(old, new)])` with an `assert old in s`). Do not use bash heredocs for code with backslashes or `$`: escapes get mangled and the harness may flag them.
- Comments in code explain why, in English. User-facing docs in Russian.
- Toggle switches are the "bit [0|1]" style; dropdowns for long lists; scenes and overlays must never open on top of the password screen, a dialog or the HTML viewer.

## Gotchas learned the hard way

- **Electron 45 clipboard is async**: `clipboard.write([new ClipboardItem({'image/png': new Blob([png])})])`; there is no `writeImage` / `readHTML`; read with `await clipboard.read(...)`.
- `fs.cpSync` crashes Node across drives (exit 127) → `copyDir` in `tools/build.js`.
- `win.maximize()` **shows** a hidden window → on a tray start maximize only on the first `show`.
- Autostart on Windows is a Task Scheduler task `N0t3b00k` (at logon, 10 s delay, no time limit, created from XML with `schtasks /Create /XML`, no admin rights): Windows once skipped the Run-key entry at logon. Old Run-key entries are migrated on start. Tests never touch the real system (autostart is faked under `NB_SELFTEST`) — once a test wiped the user's autostart entry.
- A running app with the **same userData** holds the single-instance lock → UI tests print `NO LOG`. The working copy now has its own `.appdata` on F, so tests from source do not collide with it.
- The board cancels `mousedown` (pointer events) → zones are set on `pointerdown`; synthetic events do not set `:hover` → the pointer position is tracked from `pointermove`.
- Spelling uses the Windows checker: a `contextmenu` with `preventDefault` kills Electron's suggestions; the first check is slow → warm-up at start.
- Lock flows take ~1.6 s (scrypt + key-forge animation): tests wait for the next prompt instead of fixed sleeps.
- `--keep` in `tests/ui.js` applies to every scenario of the run — run `persist1/2` separately.
- NIGHT OWL fires between 3:00 and 4:00 — disabled under self-test (`S.boot.selftest`), otherwise tests depend on the clock.
- Toast text appears ~0.4 s after `toast()` (rings style) — wait before reading it.

## Data and privacy

- Vault: `notes/<id>/note.json` + `assets/`, `settings.json`, `lock.json`, `claude/` (exports, inbox, README for the AI, heartbeat, bridge). Private notes on disk hold only `enc`.
- iPhone account: `.appdata/ios-account.json`, app password protected with DPAPI, never in the vault.
- `.gitignore` keeps `vault/`, `.appdata/`, `n0t3b00k.json`, `.mcp.json`, `.tools/`, `node_modules/`, `dist/` out of git.
