# Studio app internals (verified from code + device reads)

## Bundles, launch, logging

- Running app: `dist/resources/app.asar`, launcher `~/.local/bin/ame-200-pro-studio` →
  `~/audota4linux/launch-ame-200.sh`. Analyzable unpacked copies:
  `firmware-recovery/asar-tool/src/out/main/index.js` (main process) and
  `.../out/renderer/assets/index-*.js` (renderer).
- Launch for inspection on this machine (X11): `DISPLAY=:1 XAUTHORITY=/run/user/1000/gdm/Xauthority
  XDG_RUNTIME_DIR=/run/user/1000 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus`, then
  run the launcher in background; if :1 is not the active display, find the real one first.
- Plain launch logs main-process output only. Pass `--enable-logging=stderr --v=0` to the
  launcher (it forwards "$@") and renderer `console.log` also lands in the log as
  `INFO:CONSOLE(...)` lines. Main logs every IPC as `call event: <channel>`: grep those to
  see exactly which device writes a session sent (save-preset, change-amp-mode, change-effect,
  set-effect-param/status, add-new-effect, delete-effect …). Copy the log away before
  relaunching — each launch overwrites it.
- The app can linger a few seconds after the window closes: re-check `ps` before USB access.

## USB commands used by the app

- cmd 129 = read slot N → reply fn 45, 856B = 4-byte header + 852B blob.
- cmd 128 = read current preset → fn 128, clean 852B starting with the preset name.
- Both return identical content — CLI reads match what the app receives; there is no
  "app sees different bytes" discrepancy to chase.
- App-side device writes: cmd 2 (set current preset), effect param/status setters,
  cmd 37 (bpm), cmd 1 (save slot); cmd 59 bulk is used only by the local-preset import path.

## parsePreset & panel display (renderer) — VERIFIED 2026-12-13

- parsePreset copies the 852B blob unconditionally (no validation). The Amp/Cab panel shows
  model = `round(effectParamVal[0] × 108)` (Amp), `× (75 + irCount)` (Cab), A+C cab from
  param[7]. A correctly written CLI preset (Eddie Higain, amp 17/108) displays
  "VHX2 Higain" in the app: user-confirmed.
- "Bypass + sliders 5.0" in the panel means the bytes really are the firmware defaults
  (param[0]=0, tones 0.5). Earlier "Bypass on good presets" reports were made on slots that
  had ALREADY been reset; the empty-template/lookup-miss theory was wrong.

## Write/save path and the "zeroing" (VERIFIED 2026-12-13)

- `savePreset` sends cmd 1 = [slot, name28] ONLY: the device stores its own working buffer.
  The app never serializes its in-memory state to the slot.
- Firmware does NOT normalize or autosave on its own: CLI-written slot read via cmd 128 and
  129 stayed byte-identical through write → switch away → reload → switch away.
- An app session of connect + navigate + open blocks, with no edits, sends no writes
  (log: only set-current-preset-index/get-current-preset) and leaves every slot intact
  (verified on slots 1–8).
- The earlier zeroed slots contained FIRMWARE defaults for every effect (on=1, sub=0, plus
  hidden trailing floats like 1103 [3]=0.952381 and Amp pn=7 with 7 values). The app's
  `FxToEffectBuffer` never writes those (only effect_param_num floats, zeros after), so the
  reset happened inside the device after some app edit command. The exact command
  was not isolated (log lost). The suspects are model/effect-type selection
  (`change-amp-mode`/`change-cab-mode`/`change-effect`) followed by save.
  If it recurs, run the app with --enable-logging and read the `call event` lines.
- Clicking an already-selected effect block toggles it on/off (`set-effect-status` write).
- Bytes after the last active effect (index ≥ effectNum) keep stale data after
  deleteEffect/addEffect. Firmware ignores them; compare only 36+n×68 bytes when verifying.

## Import/migration code (exists; unverified against this bug)

- `import-local-preset` parses files as: 852B = "old version" → `migrateOldPreset` rescales
  amp floats (old ÷98 basis → ÷108) for Amp/A+C effect ids; 856B = blob + trailing u32LE
  version (1 = new, skips migration), then writes via cmd 59. Whether this path avoids the
  display/zeroing behavior above has not been tested — a lead, not a known fix.

## Pedal display shows "Bypass" for CLI-written Amp/Cab — FIX (VERIFIED 2026-12-13)

- Effects loaded with add-effect (cmd 4) store byte-identical blobs to app-made ones and
  Studio shows the right model, but the PEDAL'S OWN DISPLAY shows "Bypass" for Amp/Cab/A+C
  until the model is registered with the dedicated commands Studio uses on model selection:
  - cmd 10 = change-amp-mode: `[effectIdx, 0, 0, 0, <68-byte effect struct>]` (Amp 1501 and A+C 1500)
  - cmd 11 = change-cab-mode: `[effectIdx, paramIdx, 0, 0, float32LE]`, paramIdx 0 for Cab 1502,
    7 for the A+C cab
  then cmd 1 save. `tools/protocol.js` `writePreset` now does this automatically (after adding
  effects, before bpm/save). User-verified on the pedal display (1B → VHX2 Higain).
- Lesson: cmd 129 readback equality is NOT proof the firmware state is right. Check the
  pedal display too.
