# AUDOTA4Linux

Run the **Audota AME-200 Pro** editor (AME-200 Pro Studio) on Linux, plus a set
of dependency-free CLI tools to read, back up and write pedal presets over USB
without the Studio app.

The AME-200 Pro is a guitar multi-effects pedal. Audota only ships a Windows
and macOS editor, but the app is Electron, so its payload runs natively on
Linux on top of a stock Electron runtime: no emulator, no Wine. The app code is
left completely unmodified; we only swap the runtime.

```
official Windows installer (zip -> NSIS -> app-64.7z)
        |
        v   setup-port.sh
stock Electron 31.7.3 linux-x64  +  unmodified app.asar
        |
        v
./dist/ame-200-pro-studio
```

## Important legal note

AME-200 Pro Studio is proprietary freeware by its author (2bhacker.com / Audota).
This repository does **not** redistribute the installer, the app.asar or any
Audota binary: it is free-as-in-beer, not open source. `setup-port.sh` performs
the unpack/repackage step locally from a copy of the official installer you
download from [audota.com](https://en.audota.com/products/ame-200-pro). The
MIT-licensed parts here are the scripts, the CLI tools, the documentation and
the presets. If Audota asks to take anything down, it goes down.

## Quick start (Linux port of the editor)

Needs `7z` (7-Zip >= 17) and `curl`.

```bash
# 1) download the official Windows zip from audota.com, then:
./setup-port.sh "AME-200 Pro Studio V1_3_0 Setup_WIN.zip"
# 2) udev rule + launcher + menu entry
./install.sh          # it prints the two sudo commands for the udev rule
# 3) plug in the pedal, then:
ame-200-pro-studio
```

Verified on Arch with the 1.3.0 installer (Electron 31.7.3); newer installers
(1.3.7+) should work the same, pass their embedded Electron version as the
second argument if in doubt.

## CLI tools (no Studio app needed)

Plain Node.js (any modern version), zero dependencies, direct `/dev/hidrawN`
access. Make sure the udev rule is installed and the Studio app is closed (the
device allows a single client).

```bash
node tools/ame_read.js 40               # print preset in slot 40
node tools/ame_read.js 40 dump.ame200pro  # also save the raw blob (.ame200pro)
node tools/ame_backup.js backup/        # dump every named preset (200 slots)
node tools/ame_write.js tools/presets/cryogen.json 42   # write a preset
node tools/ame_write.js presets/Cryogen.ame200pro 42    # same, from raw blob
```

`tools/protocol.js` is a small reusable library implementing the framing, the
CRC16 and the preset blob format (see `docs/PROTOCOL.md`).

## Presets

`presets/` holds four ready-to-import `.ame200pro` files (drag them into the
Studio local preset list, or write them with `tools/ame_write.js`), and
`tools/presets/` holds the same tones as editable JSON. `presets/README.md`
documents every chain and the tone logic behind it.

## Documentation

- `docs/PROTOCOL.md`: USB framing, packet format, CRC16, command table, 852-byte
  preset blob layout, `.gnr`/IR/firmware notes.
- `docs/FX.md`: complete effect index (71 blocks, ids, parameter ranges and
  defaults) extracted from the official app, plus the measured amp/cab model
  formulas.
- `docs/PORT-NOTES-IT.md`: original Italian notes from the first porting session.
- `skill/SKILL.md`: the working notes an AI agent (Hermes) uses to author and
  flash new tones on this pedal; a compact, dense cheat-sheet of everything
  proven on real hardware.

## Repository layout

```
setup-port.sh        build ./dist from the official installer
install.sh           udev + launcher + desktop entry
launch-ame-200.sh    start the editor
ame-200-pro-studio.desktop   menu entry template (paths patched by install.sh)
udev/99-audota-ame200.rules  access permissions for 0483:0004 / 0483:5703
tools/               protocol.js, ame_read.js, ame_write.js, ame_backup.js,
                     fx.json, presets/ (JSON tone sources)
presets/             ready .ame200pro files + recipes
docs/                protocol, fx list, port notes
skill/               agent skill notes
```

## Known limitations

- Firmware update (boot-mode device `0483:5703`) is untested on Linux: try at
  your own risk and back up presets first (`tools/ame_backup.js`).
- Bulk preset import (function 59) is flaky over raw hidraw; the tools use the
  live command sequence instead, which is proven reliable.
- The editor runs with `--no-sandbox` (see `launch-ame-200.sh`); on kernels
  with unprivileged userns enabled you can set up `chrome-sandbox` instead.

## Publishing this repo

```bash
git init && git add -A && git commit -m "..."   # already done in this folder
git remote add origin git@github.com:USER/audota4linux.git
git push -u origin main
```

Never add these to git: the official installer zip, `dist/`, `work/` (all
covered by `.gitignore`).
