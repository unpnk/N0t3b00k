# [N0t3b00k]

[Читать по-русски](README.ru.md)

![A note on the left, its board on the right](docs/img/split.png)

First of all, this is a notebook for working with **Claude Code** and **Codex**. You write down what you want, the assistant opens the note, reads it, answers right there and draws a diagram on the board if words aren't enough. No more pasting the same wall of text into the terminal.

It's also just a notebook. I had notes in one program and references in another, and spent half the day pressing Alt+Tab. So here every note has a back side: flip it and you get an endless board. Throw pictures on it, videos, stickers, arrows. Or keep both halves open and drag the border wherever it gets in the way less.

It looks like a terminal that somebody decided to keep tidy. There are ASCII creatures living in the corner of the menu. They do nothing useful.

**[Download for Windows](../../releases/latest)** (the file that ends with `win64.zip`). Unzip it anywhere, run `N0t3b00k.exe`, that's the whole installation. Windows will probably grumble about an unknown publisher: a signing certificate costs money and this thing is free. *More info → Run anyway*.

## Claude Code and Codex

There is a small creature button in the header of every note. Press it and the assistant can open that note, fix the text, build a diagram, put pictures on the board. You can share a whole folder too. Notes without the button don't exist for it.

To connect: `C0NF1G → AI`, pick Claude or Codex, copy the command, run it in a terminal. It's an ordinary MCP server and it comes with the program. Boards reach the assistant as short lines of text instead of a heap of JSON, so tokens last longer. All its tricks are listed in [docs/CLAUDE_READING_GUIDE.md](docs/CLAUDE_READING_GUIDE.md) (in Russian, the assistant doesn't mind).

This is how the notebook itself was made, by the way. I wrote lists of complaints in it, Claude read them from there and went to fix things. Then I wrote the next list.

## What else is in there

![A note with a table that counts](docs/img/text.png)

Text works the way you'd guess, plus `/` opens a menu of blocks and `[[` links to another note. Tables can count. Type `=B2*C2` or `=SUM(D2:D4)` and forget about the calculator.

The board eats jpg, png, mp4 and PureRef files. Hold Shift to grab several things, pull a corner and they grow together. Alt+A lines them up on the left, Alt+H through the middle; the other buttons are at the top, next to line weight.

Ctrl+K digs through everything you ever wrote, boards included. Ctrl+F looks inside the open note. Ctrl+Alt+N catches a thought while you are in some other program, and the window goes away by itself.

Ad people get a separate gift: drop an HTML playable into a note and press PLAYABLE. It runs in a phone frame, and every tap on the CTA goes to a log.

![The password screen](docs/img/lock.png)

Private notes sit behind this screen. They are encrypted on disk (AES-256, the key is made from your password), so forgetting both the password and the recovery phrase means goodbye. I can't help, nobody can.

![Same board, another theme](docs/img/phosphor.png)

Six themes are in the menu. More are hidden, along with ten achievements. One of them has to do with the monkey.

## Where my notes are

In the `vault` folder next to the exe. Plain files, no account, no server. Copy the folder to another computer and you've moved. The app goes online for one thing: once a day it asks GitHub whether there is a new version, and you can turn that off in `C0NF1G → ABOUT`. iPhone sync works only if you switch it on, and it runs through your own Gmail.

When a new version is out, the number in the title bar lights up. Click, update, your notes stay where they were.

It eats about 240 MB of memory, because it's Electron and there is no hiding that. When another program is in front the animations freeze and CPU use drops under one percent of a core. After Effects renders in peace.

Only Windows for now. The interface speaks English and Russian.

## If you want to dig in the code

```powershell
git clone https://github.com/unpnk/N0t3b00k.git
cd N0t3b00k
powershell -ExecutionPolicy Bypass -File tools\setup.ps1
.\N0t3b00k.cmd
```

The script puts its own Node and Electron into `.tools` inside the project and leaves the rest of your system alone.

```powershell
.tools\node\node.exe tests\all.js                      # all the tests, ten minutes or so
.tools\node\node.exe tools\build.js --out D:\N0t3b00k   # a portable exe
```

Tests open real windows, on the second monitor if you have one. My favourite is `tests/fuzz.js`: it pokes the board at random some sixteen thousand times and checks that it survived.

Found a bug? Open an issue and tell me what you pressed. "It broke" also counts, but it takes longer.

MIT. Made by UNPNK with Claude Code. Neither Anthropic nor OpenAI has anything to do with this project.
