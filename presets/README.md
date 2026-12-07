# Preset recipes

Four tones, all proven on real hardware (written to the pedal and played).
Each `.ame200pro` file is a raw preset blob importable by dragging it into the
Studio app local preset list, or flashable with
`node ../tools/ame_write.js FILE SLOT`. The same recipes exist as editable JSON
in `../tools/presets/`.

Parameter values below are UI values (0..10). Effect ids and parameter names:
`docs/FX.md`.

## Everlong FF (slot example: 40, bpm 158)

Grohl, Colour and the Shape school. Chain:

1. NS gate (id 1400): filter 1.0, thresh 10, dec 4.0
2. Green Drive (id 1103, TS808 style) as boost: 2.0 / 10 / 8.5
3. Amp (id 1501): JCM2000 DSL100W Higain (float 0.5455), gain 7.2,
   bass 4.5, mid 6.5, treb 5.8, pres 5.5, vol 6.8
4. Cab (id 1502): 1960A (float 0.2083)
5. Room-ish reverb light

Drop D, bridge pickup, no palm mute in the main riff (high-position octaves
over the open low D).

## Beggin Maneskin (slot 41, bpm 120)

Garage jangle. DynaComp (id 1200) at 4/6 -> light Green Drive boost
(1.5/9/8.5) -> 65 Deluxe Reverb Clean amp (float 0.3434) with a bit of
spring: Chicken-style spring reverb at the end. Bassy treble 5.5, mid 6.5.

## Cryogen - Muse (slot 42, bpm 140)

Cryogen descends from Plug-In Baby: Fuzz Factory into an AC30 Top Boost
(Bellamy's documented rig).

1. NS gate: 1.3 / 10 / 4.0
2. Industrial Fuzz (id 1115, ZVEX Fuzz Factory clone): drive 9.5, gate 2.5, vol 7.5
3. Amp (id 1501): AC30 Drive (float 1.0): gain 9.5, bass 5.0, mid 7.0,
   treb 7.5, pres 7.0, vol 8.0
4. Cab (id 1502): AC30 212 (float 0.3333)
5. 5-band EQ (kept off in this patch)
6. MOD_REVERB: 4.1 / 4.3 / 3.9 / 4.2 / 4.0, out 9.5

## Bleed It Out - Linkin Park (slot 43, bpm 131)

Tone matching went through several tries; what landed closest: Rectifier
school with a RAT in front (tonemirror-style patches lean JCM800,
tonesmatch-style lean Rectifier+Rat: the Rectifier version won by ear).

1. NS gate: 1.3 / 10 / 4.0
2. ProCo RAT style (id 1110): drive 6.5, tone 5.0, vol 7.0
3. Amp (id 1501): Mesa California Triple Rec Higain (float 0.7273):
   gain 8.0, bass 6.0, mid 4.0, treb 7.0, pres 6.0, vol 6.5
4. Cab (id 1502): Recto Traditional 412
5. TS808 boost present but off; reverb off
