---
name: audota-ame200
description: Use when editing Audota AME-200 Pro presets or firmware.
version: 1.0.0
author: Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [audota, ame-200, guitar, pedal, usb-hid, presets, firmware]
    related_skills: [github]
---

# Audota AME-200 Pro (USB preset & firmware work)

Guitar multi-effects pedal (Audota/Mooer family) driven from Linux over USB HID.
Normal mode `0483:0004`, firmware boot mode `0483:5703`. The work lives in the repo
`~/audota4linux` (GitHub k3ksi/audota4linux): dependency-free Node CLI tools under
`tools/`, docs under `docs/`.

## When to Use

The user asks to build/edit/clear pedal presets ("put song X in position 2C"), change
names/BPM/effect chains, back up or restore pedal sounds, or update/recover the AME-200
Pro firmware over USB from Linux.

## Always-on rules

1. Read the repo's own docs first — they are the authoritative protocol reference:
   `skill/SKILL.md` (commands, blob layout, rebuild recipe), `docs/FX.md` + `tools/fx.json`
   (effect catalog with params/defaults), `firmware-recovery/README.md` (boot-mode
   flashing). This skill only adds what those lack.
2. Close the AME-200 Pro Studio app before any direct USB work — check with
   `ps -eo pid,comm | awk '$2 ~ /ame-200/'` (pgrep false-positives on wrapper shells).
   Ask the user to close it or get explicit permission to kill it; never kill silently.
   Studio also caches device state: presets written via USB while it is open are invisible
   until the app reconnects, and saving from a stale session overwrites device slots with
   cached (possibly corrupted) values — after any user Studio session, read slots back and
   re-verify before declaring a layout done. Observed: a Studio session can leave Amp/Cab/A+C
   zeroed (model 0 = Bypass) in slots the app did not create.
   The Studio Amp/Cab/A+C panel shows "Bypass" + default 5.0 sliders for factory or
   CLI-written presets even when the device bytes are correct — display-layer bug; judge
   correctness by raw readback (param[0]×108 / ×75 = integer), never by the app panel.
   The verified in-app fix is manual model selection + save per preset; never suggest
   "open it and press save" — a bare save writes the panel's zeroed state to the slot and
   destroys the stored model.
3. Back up before any write: `node tools/ame_backup.js OUTDIR` (all 200 slots → one
   `.ame200pro` each + index.json). Restore a slot with `node tools/ame_write.js FILE SLOT`.
4. Write presets only through `tools/ame_write.js` (JSON → live commands → byte-exact
   readback verify). Bulk import (cmd 59) is unreliable over hidraw — never use it.
5. Never commit vendor material to the repo (app.asar extractions, `.mr` firmware images,
   scraped pages): stage explicit paths and confirm ignores with `git check-ignore -v`.
6. The user names pedal positions as group+letter ("2C"); convert to a slot index before
   writing (addressing below) and confirm the final layout by reading slot names back.

## Preset addressing

200 slots = 50 groups × 4 presets A–D: footswitches A–D select within a group, A+B / C+D
change group. Slot index = (group−1)*4 + letter with A=0…D=3 → "1A"=0, "1D"=3, "2C"=6,
"3A"=8. Each preset: name[28] + BPM + up to 12 effect modules (68-byte structs).

## Firmware

`firmware-recovery/flash_firmware.py` (libusb/hidapi, run `--probe` first, SHA256-gated)
is the verified updater/recovery tool — see its README for the boot-mode protocol. Never
interrupt USB/power mid-flash; re-running after an interruption is safe because the
bootloader lives in a separate flash region.

## Building song-tone presets

→ `references/preset-models.md`: amp/cab model numbering (official manual table → wire
floats, with hardware-verified anchors), parameter shapes verified on real device presets,
and the rig-research → pedal-mapping workflow.

## Studio app internals

→ `references/studio-app-internals.md`: where the Electron bundles live, what parsePreset
and save actually do (verified from code), USB read commands (cmd 128/129), how to launch
Studio on this machine for inspection, and logging gotchas.

## Current pedalboard (verified 2026-12-13)

Slots 1–8 (1B–3A) = song presets written via CLI, user-verified: models shown in Studio,
sound on the pedal, persistence after an app navigation session, and correct model names on
the pedal display (needs cmd 10/11 model registration; see studio-app-internals.md). Source blobs:
`~/audota4linux/tools/presets/final/slotN.bin` (rewrite with `writePreset`, from a
`parseBlob`'d blob). Slot 0 = Deluxe Clean (fixed in-app). Slots 9–11 = Studio-made test1–3.
