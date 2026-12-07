# USB preset tools

Plain Node.js (>= 14), zero dependencies, direct `/dev/hidrawN` access.

Prerequisites:

- udev rule installed (`udev/99-audota-ame200.rules`, see `install.sh` output)
- the pedal plugged in and powered on
- the Studio desktop app closed (single-client device)

| tool | purpose |
|---|---|
| `ame_read.js SLOT [out.ame200pro]` | print a preset, optionally save its blob |
| `ame_backup.js OUTDIR [FIRST LAST]` | dump every named preset of the pedal |
| `ame_write.js FILE SLOT` | flash a preset (`.ame200pro` blob or JSON) into a slot, verify by readback |
| `protocol.js` | reusable library: framing, CRC16, command set, blob codec |
| `fx.json` | all 71 effect blocks (id, name, params, ranges) from the official app |
| `presets/*.json` | tone sources: `{name, bpm, effects: [{id, on, sub, params}]}` with UI values (0..10) |

`ame_write.js` rebuilds the slot with live commands (clear chain, add
effects, bpm, save) and verifies by reading the slot back. It takes about a
second per effect by design: the pedal needs the pacing.

Authoring new tones: pick effect ids and parameter ranges from `fx.json` or
`../docs/FX.md`, edit a copy of one of the JSON presets, flash it to a free
slot, play, iterate. Amp and cab blocks take model floats (amp = model/99,
cab = (model-1)/72): the JSON stores the x10 form, for instance AC30 212 cab
is `3.333` in JSON (= 0.3333 on the wire).
