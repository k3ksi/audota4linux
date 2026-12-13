---
name: audota-ame200-usb
description: Use when editing Audota AME-200 Pro presets over USB HID.
---

# Audota AME-200 Pro - direct USB preset editing

Device: HID 0483:0004 (udev rule in ~/audota-studio-port; hidraw index varies, resolve via sysfs idVendor/idProduct). Publishable repo with proven dependency-free CLI tools (tools/protocol.js, ame_read/write/backup.js): ~/Desktop/AUDOTA4Linux (git). Scratch ame_write*.js scripts are gone; use the tools there. **Close the Studio app first** (`pgrep -f ame-200-pro-studio`) - it monopolizes the device and direct commands time out.

## Protocol (from ~/Desktop/Projects/AUDOTA/work/asar/out/main/index.js)

Frame: `[0x00, payload_len(1B), packet]` via fs.writeSync on /dev/hidraw2 (O_RDWR|O_NONBLOCK). Packets >63B split into 63B frames, one HID report each: `[0, len, 63B]`.
Packet: `AA 55 | len u16LE | identify(11=PC) | cmd u8 | data | CRC16 hi,lo`. CRC16: poly table 256-entry (extract `CRC_TABLE` from main index.js), init 0, final XOR 0xFFFF, MSB first.
RX: first byte of each 64B report = valid payload length; feed stream parser for AA55 packets, verify CRC.

## Commands (data)

- 2: set current preset index [idx]
- 4: add effect - 68B struct: `id u16LE | paramNum u8 | on u8 | sub u8 | 3 pad | 15 float32LE params` (2 frames OK)
- 5: [idx, on] · 6: [idx] remove · 8: param change `[idx, paramIdx, 0,0, float32]` · 37: preset BPM float `(bpm-40)/220` · 1: save preset `[idx, name28ascii]` · 129→resp fn 45: read preset (data.subarray(4) = 852B blob) · 136: toggle connection · 67: [0]lock/[1]unlock · 42: reset

**Multi-frame bulk import (cmd 59, 856B/14 frames) is NOT reliable via raw hidraw - device never answers fn 65.** Build presets by live commands (2 + 4×N + 37 + 1) with ~250ms between commands, verified by 129 readback. Working scripts: ~/.hermes/cache/scratch/ame_write2.js (fresh slot), ame_write3.js (rebuild existing slot); node, no deps; run with ~/.hermes/tools/node-26*/bin/node.

## Preset blob (852B)

name[28] | bpm f32@28 (scale (bpm-40)/220) | effectNum u8@32 | 12 slots × 68B @36. Params stored normalized 0..1 = UI value/10; last float often out-level (0.9524 = 20/21). AMP slot float[0]=amp model idx/99, CAB float[0]=cab idx/72 (legacy ≤ V1.3.2; V1.3.8: idx/108 and idx/75) (e.g. AC30212 = 0.3333, AC30 Drive model = 1.0, AC30 Clean = 0.9898). Local file ext `.ame200pro` = blob, importable by Studio (drag in local preset list).

## FX ids (FxIndex enum)

1100-1121 OD (1115 IndustrialFuzz = ZVEX Fuzz Factory, 1112 FullDrive, 1120 MuffFuzz), 1200-1203 COMP, 1300-1305 FILTER, 1400 NS, 1500 AMP+CAB combo / 1501 AMP only / 1502 CAB only, 1600-1602 EQ, 1700-1718 MOD, 1800-1806 DELAY, 1900-1905 REVERB. Full defs with param names/defaults: scrape from out/renderer/assets/index-7BvylbFQ.js (`effect_param_list` blocks).

## Rebuilding an existing slot (verified 2026-10-31 on slots 40/41)

Set current (2), delete all existing modules with cmd 6 [0] repeated (deleting index 0 each time, ~200ms), then add chain (4), BPM (37), save (1). Script: ~/.hermes/cache/scratch/ame_write3.js. Full factory backup: ~/.hermes/cache/scratch/ame_presets.json (restore any preset via cmd 59 import if bulk import ever works, or via Studio Restore from backup).

**LEGACY, firmware ≤ V1.3.2 only — on V1.3.8 use amp = idx/108, cab = idx/75, see `audota-ame200/references/preset-models.md`.** Amp type float = model_idx/99 where idx = manual_ToneSettings_No + 1 (AC30 Clean 98→0.9898, AC30 Drive 99→1.0, JCM2000DSL100W Higain 54→0.5455, 65DeluxeReverbClean 34→0.3434). Cab float = (No-1)/72 (1960A=0.2083, AC30212=0.3333, 65Deluxe112=0.0972). NS/OD/COMP trailing float 0.9 = out; reverb/EQ out 0.9524.

Written presets: slot 40 'Everlong FF' (NS + TS808 boost 0.2/1.0/0.85 + DSL100 Higain + 1960A + Room light, BPM 158 - Grohl Colour-and-the-Shape tone), slot 41 'Beggin Maneskin' (DynaComp + light TS808 + 65 Deluxe Reverb Clean + 112 cab + Chicken spring verb, BPM 120 - garage-jangle), slot 42 Cryogen, slot 43 'Bleed It Out LP' v3 = NS + ProCo RAT (drive .65) + Mesa CaliTripleRecHigain g8/b6/m4/t7/p6/v6.5 + RectoTraditional412 + TS808 off + reverb off, BPM 131 (sources: tonemirror=JCM800 school, tonesmatch=Rectifier+Rat school; went Rectifier after v1/v2 'not close'). Bridge pickup, Drop D, no palm-mute in main riff (high-position octaves over open low D). Files in ~/Desktop/Projects/AUDOTA/*.ame200pro (copies in ~/Desktop/AUDOTA4Linux/presets/).

## Muse "Cryogen" preset (written to slot 42, 2026-10-31)

Chain: NS[.13,1,.4,.95] → IndustrialFuzz drive .95/gate .25/vol .75 → AMP AC30 Drive gain .95 bass .5 mid .7 treb .75 pres .7 vol .8 → CAB AC30212 mic .9464 → 5BAND EQ off → MOD_REVERB [.41,.43,.39,.42,.4,.95]. BPM 140. File: ~/Desktop/AUDOTA/Cryogen.ame200pro. Tone logic: Cryogen = Plug-In-Baby lineage → Fuzz Factory into AC30 Top Boost (Bellamy's documented rig).
