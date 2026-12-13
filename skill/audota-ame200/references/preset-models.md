# AME-200 Pro preset construction reference

## Amp / cab model numbering (firmware V1.3.8 — CONFIRMED on device)

Effect ids 1500 (Amp+Cab), 1501 (Amp), 1502 (Cab): the first float selects the model.
Blob floats are normalized 0–1; JSON/UI values = wire × 10 (`ame_write.js` divides by 10).

- **amp wire float = index / 108** → amp UI = index / 10.8
- **cab wire float = index / 75** → cab UI = index / 7.5
- Amp+Cab (1500): param[0] = amp model (same /108), param[7] = cab (same /75)
- Index 0 = "Bypass" for both lists; index N = manual model No N (amp table has 99 entries
  incl. Bypass, cab 56). Divisors are NOT list lengths — they are fixed (108, 75).

Verified two ways on 2026-12-12 (V1.3.8):
1. App's own writes (user saved test presets in Studio): amp float 0.370370 = 40/108,
   cab 0.386667 = 29/75, A+C 11/108 + 6/75 — exact.
2. Factory preset floats decode exactly: Jz120 amp 0.3981 = 43/108 (Jazz C 120),
   Deluxe Clean A+C 0.3056 = 33/108 (65 Dlux Reverb Clean) + param[7] 0.12 = 9/75
   (Blues Dlux 112), Eddie Higain amp 0.1574 = 17/108 (VHX2 Higain) + cab 0.72 = 54/75
   (5051III G12 412).

**LEGACY (firmware ≤ V1.3.2, DO NOT USE after an update):** amp (No+1)/99, cab (No−1)/72.
After a firmware update, old-float presets resolve to "Bypass" in the app (display does
`round(value × (list.length − 1))` over AMP_TYPE_LIST + per-preset ADT slots); if Studio
shows them as Bypass. Zeroed amp/cab (pn=7 [0.0, 0.5×6]) are firmware defaults written
after some in-app edit + save (see studio-app-internals.md). Plain navigation in Studio does
not modify slots. Always re-map models after a firmware update.

### Model tables: where to get them

The Studio renderer bundle DOES contain the full tables (contrary to earlier notes):
`AMP_TYPE_LIST` (99 names) and `CAB_TYPE` (56 `{name, value}` pairs) in
`asar-tool/src/out/renderer/assets/index-*.js`. Extract with a bracket-matched scan for
`name: "..."` inside each array. The official manual PDF "Tone Settings" tables use the
same numbering (amp No == list index). Amp entries also carry `cab_type`/`mic_type` — the
manufacturer-recommended cab pairing (e.g. JMC2000 DSL 100W Higain → cab_type 17
"Racto Traditional 412", Cali TripleRec Higain → 21 "PC412HP8 412", 65 Dlux Reverb Clean
→ 9 "Blues Dlux 112", Twin R Clean → 13 "Jazz C 120 212", JMC800 Higain → 34
"Cali V30 412"). Manual PDF:
https://media.rockboard.de/Artikell_PDF/Manual_PDF/Audota/AME-200_Pro_Manual_EN_V01_2025.pdf

## Parameter shapes verified on hardware

JSON `params` are UI values (0–10 scale). Shapes below come from presets that read back
byte-exact from the device:

| FX | id | paramNum | params |
|---|---|---|---|
| Noise Suppresser | 1400 | 4 | [filter, gate, 4.0, 9.524] |
| Green Drive (TS808) | 1103 | 3 | [drive, tone, level, 9.0] |
| Mouse Dist (ProCo Rat) | 1110 | 3 | [drive, tone, volume, 5.0, 5.0, 9.0] |
| Dyna Comp | 1200 | 2 | [4.0, 6.0, 8.0, 9.0] |
| Amp+Cab | 1500 | 15 | [modelUI, Gain, Bass, Middle, Treble, Presence, Volume, cabIdx×10/75, 8.9286, 0.0, 0.0, 1.3913, 1.3, 0.0, 0.1333] — tail constant across app-saved A+C presets |
| Amp | 1501 | 6 or 7 | App-added: pn 6 = [modelUI, Gain, Bass, Middle, Treble, Presence]; app-saved/rewritten: pn 7 adds Volume. Model selection seeds Gain…Volume from the AMP_TYPE_LIST template (÷10); the float after those 6 holds Volume even when pn=6 — ALWAYS set it (template vonlume÷10); 0 there = amp near-silent |
| Cab | 1502 | 7 | App-era: [cabUI, 8.9286, 0.0, 0.0, 1.3913, 1.3, 0.0] (app-created test presets + app saves); factory tail [cabUI, 9.464, 0.0, 0.5, 1.5, 1.3] also plays fine |
| Reverbs with 3 labels (Room/Plate/Chicken…) | 1900–1905 | labels+1 | [...labels, 9.524] |

Chorus/delay families (17xx/18xx) have hidden params beyond their labels that were never
verified on device — prefer verified effect types, or copy shapes from real device presets
found while scanning a backup; do not guess hidden slots.

## Song-tone workflow

1. Research the documented rig: amp model + knob numbers (0–10), pedals, BPM, tuning.
   Cross-check tone-mirror/toneadapt/knobmastr-style sources against each other; they often
   disagree on BPM and gain — prefer the most-cited range and say so.
2. Map to the nearest pedal models via the model tables; signature pedals have direct
   catalog counterparts (MXR Distortion+ → Plus Dist 1121, ProCo Rat → Mouse Dist 1110 or
   Classic Dist 1119, TS808 → Green Drive 1103, Dual Rectifier → Cali TripleRec Higain).
3. Keep chains ≤ 12 modules; high-gain presets start with the NS (gate maxed).
4. Write with `tools/ame_write.js FILE SLOT`, require readback OK, then verify model
   resolution independently: read the raw blob back and check `param[0] × 108` (amp) /
   `× 75` (cab) lands on an exact integer — that is what the app display resolves.
   Then let the user confirm by ear and iterate one parameter at a time. Do not use the
   Studio panel as confirmation for CLI-written presets: it shows Bypass there regardless of
   stored bytes (SKILL.md always-on rule 2); in-app display only becomes meaningful after the
   user manually selects the model and saves that preset.

## Example mappings (research-derived starting points; tone validation is the user's ear)

| Target tone | Chain |
|---|---|
| Fender clean ("Deluxe Clean") | 65 Deluxe Reverb Clean amp + 112 cab + light Chicken (spring) reverb |
| EVH high gain | NS + VHX2 Higain (idx 17; gain ~7.5, mid 7, bass ~5.5) + 5051III G12 412 cab (idx 54) |
| Foo Fighters "Everlong" dist | NS + JMC2000 DSL 100W Higain (idx 53) + Racto Traditional 412 (idx 17); distorted variant: Mouse Dist + Cali TripleRec Higain (idx 71, bass ~7.5) |
| Nu-metal rhythm ("Bring Me to Life") | NS + TripleRec Higain gain 8/bass 6/mid 4/treb 6/pres 6 + PC412HP8 412 (idx 21) + light Room |
| Alt-rock clean ("The Kill" C) | Twin R Clean (idx 37) + Jazz C 120 212 (idx 13) + light chorus/delay copied from factory shapes |
| Alt-rock dist ("The Kill" D) | NS + JMC2000 DSL 100W Higain gain ~7.5 + Racto Traditional 412 |
| Randy Rhoads ("Crazy Train") | JCM800 Higain (idx 56; bass ~3.5, mid 6.5, treb 7) + Cali V30 412 (idx 34); Plus Dist 1121 has no device-verified param shape yet |

BPM references for delay/reverb sync: Everlong 158, Bring Me to Life ~96, The Kill 92,
Crazy Train ~138.
