# AME-200 Pro effect index (FxIndex)

Machine-readable copy: `../tools/fx.json`. Extracted from the AME-200 Pro Studio renderer
(`out/renderer/assets/index-7BvylbFQ.js`, v1.3.0). Parameter values are UI values (0..10
unless noted); the wire format stores them divided by 10.

## Overdrive / distortion (G_OD)

| id | name | params (default, min..max) |
|---|---|---|
| 1100 | Treble Boost _[Treble Boost]_ | Volume (9.5, 0.0..10.0) |
| 1101 | RC Drive _[RC]_ | Bass (3.5, 0.0..10.0), Treble (5.0, 0.0..10.0), Gain (4.0, 0.0..10.0), Volume (7.8, 0.0..10.0) |
| 1102 | SunSet _[Strymon sunset]_ | Bass (5.0, 0.0..10.0), Treble (5.0, 0.0..10.0), Gain (4.5, 0.0..10.0), Volume (7.8, 0.0..10.0) |
| 1103 | Green Drive _[808]_ | Drive (2.0, 0.0..10.0), Tone (8.0, 0.0..10.0), Level (8.9, 0.0..10.0) |
| 1104 | Drive One _[OD1]_ | Drive (3.5, 0.0..10.0), Tone (8.5, 0.0..10.0), Level (9.3, 0.0..10.0) |
| 1105 | Mollor Drive _[T Rex Moller Drive]_ | Gain (4.0, 0.0..10.0), Bass (5.0, 0.0..10.0), Treble (5.0, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1106 | Clone Drive _[Klon]_ | Gain (6.0, 0.0..10.0), Treble (8.5, 0.0..10.0), Level (7.8, 0.0..10.0) |
| 1107 | Tube Drive _[Tube Drive]_ | Drive (5.0, 0.0..10.0), Low (5.0, 0.0..10.0), High (5.0, 0.0..10.0), Volume (8.7, 0.0..10.0) |
| 1108 | PI Fuzz _[Big pi]_ | Drive (3.9, 0.0..10.0), Tone (8.8, 0.0..10.0), Gain (9.0, 0.0..10.0) |
| 1109 | Face Fuze _[Fuzz Face]_ | Gain (3.0, 0.0..10.0), Volume (7.0, 0.0..10.0) |
| 1110 | Mouse Dist _[Rat]_ | Drive (3.2, 0.0..10.0), Tone (9.0, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1111 | Dist One _[DS1]_ | Drive (3.6, 0.0..10.0), Tone (6.7, 0.0..10.0), Volume (9.5, 0.0..10.0) |
| 1112 | Full Drive _[OCD]_ | Drive (3.8, 0.0..10.0), Tone (10.0, 0.0..10.0), Volume (8.7, 0.0..10.0) |
| 1113 | Legacy Drive _[Carvin® VLD1 Legacy Drive]_ | Drive (4.0, 0.0..10.0), Bass (3.5, 0.0..10.0), Middle (5.0, 0.0..10.0), Treble (5.0, 0.0..10.0), Presence (5.0, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1114 | HM Two _[BOSS HM-2]_ | Distortion (4.0, 0.0..10.0), Low (5.0, 0.0..10.0), High (5.0, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1115 | Industrial Fuze _[Fuzz Factory]_ | Drive (9.0, 0.0..10.0), Gate (1.0, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1116 | Ampog Scrambler _[BOSS HM-2]_ | Drive (4.0, 0.0..10.0), Blend (5.0, 0.0..10.0), Treble (5.0, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1117 | OD250 _[DOD Overdrive/Preamp 250]_ | Gain (3.0, 0.0..10.0), Volume (9.3, 0.0..10.0) |
| 1118 | Zone _[BOSS Metal Zone]_ | Distortion (4.0, 0.0..10.0), Level (9.0, 0.0..10.0) |
| 1119 | Classic Dist _[ProCo RAT]_ | Distortion (5.0, 0.0..10.0), Filter (8.6, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1120 | Muff Fuze _[Electro-Harmonix Big Muff Pi]_ | Sustain (8.0, 0.0..10.0), Tone (9.6, 0.0..10.0), Volume (9.0, 0.0..10.0) |
| 1121 | Plus Dist _[MXR™ Distortion Plus]_ | Distortion (5.0, 0.0..10.0), Output (9.0, 0.0..10.0) |

## Compressors (G_COMP)

| id | name | params (default, min..max) |
|---|---|---|
| 1200 | Dyna Comp _[MXR Dyna comp]_ | Sensitive (9.0, 0.0..10.0) |
| 1201 | CS Comp _[BOSS CS]_ | Attack (9.0, 0.0..10.0), Sustain (3.9, 0.0..10.0), Tone (9.7, 0.0..10.0) |
| 1202 | SP Comp _[SP Comp]_ | Comp (9.0, 0.0..10.0) |
| 1203 | Cali Comp _[Cali76]_ | Dry (3.3, 0.0..10.0), ATT/Rel (9.0, 0.0..10.0), HPF (2.9, 0.0..10.0) |

## Filters (G_FILTER)

| id | name | params (default, min..max) |
|---|---|---|
| 1300 | Q Filter _[Q-tron]_ | Response (2.6, 0.0..10.0), Range (7.6, 0.0..10.0), Peak (7.4, 0.0..10.0), Gain (5.4, 0.0..10.0), Boost (8.5, 0.0..10.0) |
| 1301 | Dyna Wah _[Dynamic wah]_ | Depth (7.6, 0.0..10.0), Sensitive (2.5, 0.0..10.0) |
| 1302 | VX Wah _[Vox 846]_ | Position (0.5, 0.0..10.0), Mix (8.5, 0.0..10.0) |
| 1303 | Cry Wah _[Dunlop cry baby]_ | Position (0.5, 0.0..10.0), Mix (9.4, 0.0..10.0) |
| 1304 | Fasel Wah _[Dunlop cry baby fasel model 310]_ | Position (0.5, 0.0..10.0), Mix (9.0, 0.0..10.0) |

## Noise gate (G_NOISE_GATE)

| id | name | params (default, min..max) |
|---|---|---|
| 1400 | Noise Suppresser _[Noise Suppresser]_ | Noise Filter (1.3, 0.0..10.0), Gate (3.6, 0.0..10.0) |

## Amp / cab models (G_AMP_CAB)

| id | name | params (default, min..max) |
|---|---|---|
| 1500 | Amp+Cab _[逆向建模模型]_ |  |
| 1501 | Amp _[IR]_ |  |
| 1502 | Cab |  |

## Equalizers (G_EQ)

| id | name | params (default, min..max) |
|---|---|---|
| 1600 | 3-Band EQ |  |
| 1601 | Cali 5-Band EQ _[Mark iv Graphic EQ]_ |  |
| 1602 | 7 Band EQ _[Boss GEB7]_ |  |

## Modulation and FX (G_FX)

| id | name | params (default, min..max) |
|---|---|---|
| 1700 | One17 Flanger _[MXR® 117 Flanger]_ | Width (8.1, 0.0..10.0), Speed (2.2, 0.0..10.0), Regen (6.7, 0.0..10.0) |
| 1701 | EM Chord Flanger _[Electro-Harmonix® Deluxe EM--Flanger]_ | Color (8.2, 0.0..10.0), Range (9.3, 0.0..10.0), Rate (2.1, 0.0..10.0) |
| 1702 | Jet Flanger _[Strymon Mobius]_ | Range (10.0, 0.0..10.0), Delay (4.0, 1.0..50.0), Depth (8.7, 0.1..10.0) |
| 1703 | Nigty Phaser _[MXR® Phase 90]_ | Speed (3.0, 0.0..10.0), Depth (9.0, 0.0..10.0) |
| 1704 | Stone Phaser _[Electro-Harmonix Small Stone]_ | Speed (1.7, 0.0..10.0), Depth (6.0, 0.0..10.0) |
| 1705 | 70s Phaser _[Strymon Mobius]_ | Depth (7.5, 0.1..10.0), Tone (9.8, 0.0..10.0) |
| 1706 | Vibrato _[BOSS® VB-2 Vibrato]_ | Rate (3.6, 0.0..10.0), Depth (5.6, 0.0..10.0) |
| 1707 | Tri-Chorus _[DyTronics Tri-Stereo Chorus(Rank)]_ | Chorus Mix (8.4, 0.0..10.0), Depth (9.7, 0.0..10.0) |
| 1708 | Ensemble Chorus _[BOSS® CE-1]_ | Rate (2.0, 0.0..10.0), Depth (8.6, 0.0..10.0), Tone (10.0, 0.0..10.0) |
| 1709 | Analog Chorus _[经典模型]_ | Depth (8.5, 0.0..10.0), Tone (10.0, 0.0..10.0) |
| 1710 | Whammy _[Whammy]_ | Position (5.0, 0.0..10.0), Tone (10.0, 0.0..10.0) |
| 1711 | AC Tremolo _[Vox® AC-15 Tremolo]_ | Speed (2.5, 0.0..10.0), Depth (7.5, 0.0..10.0) |
| 1712 | Opti Tremolo _[Fender® optical tremolo circuit]_ | Speed (2.0, 0.0..10.0), Depth (6.5, 0.0..10.0) |
| 1713 | Rotary _[Leslie® 145(实体) - Rotary 参考strymon]_ | Mic Distance (3.0, 0.0..10.0), Rotor Speed (2.5, 0.0..10.0), Depth (6.7, 0.0..10.0) |
| 1714 | Pitch Shifter _[Pitch Shifter(自己模型)]_ | Pitch (12.0, -12.0..12.0), Mix (5.0, 0.0..10.0) |
| 1715 | Pitch Shifter (Poly) _[Pitch Shifter(自己模型)]_ | Pitch (12.0, -12.0..12.0), Mix (5.0, 0.0..10.0) |
| 1716 | Acoustic Sim _[boss Acoustic Sim]_ | Mode (4.0, 1.0..6.0), Body (4.0, 0.0..10.0), Top (8.0, 0.0..10.0) |
| 1717 | Slow Gear _[boss Slow gear]_ | Attack (5.0, 0.0..10.0) |
| 1718 | Octave _[EH Octave]_ | Sub (8.0, 0.0..10.0), Up (8.0, 0.0..10.0), Dry (8.0, 0.0..10.0) |

## Delays (G_DELAY)

| id | name | params (default, min..max) |
|---|---|---|
| 1800 | Digital Delay _[Digital Delay]_ | Feedback (2.5, 0.0..10.0), Mix (2.7, 0.0..10.0) |
| 1801 | Analog Delay _[Analog Delay]_ | Feedback (2.9, 0.0..10.0), Mix (3.0, 0.0..10.0) |
| 1802 | Man Delay _[Man Delay]_ | Feedback (2.7, 0.0..10.0), Mod Depth (6.8, 0.0..10.0), Blend (8.4, 0.0..10.0), Mix (3.1, 0.0..10.0) |
| 1803 | DM Delay _[DM Delay]_ | Repeat Rate (1.6, 0.0..10.0), Echo (3.9, 0.0..10.0), Intensity (5.4, 0.0..10.0) |
| 1804 | Reverse Delay _[Reverse Delay]_ | Feedback (2.5, 0.0..10.0), Mix (2.7, 0.0..10.0) |
| 1805 | PingPong Delay _[PingPong Delay]_ | Feedback (2.5, 0.0..10.0), Mix (2.7, 0.0..10.0) |
| 1806 | Dynamic Delay _[PingPong Delay]_ | Feedback (2.5, 0.0..10.0), Mix (2.7, 0.0..10.0), Dynamic (5.0, 0.0..10.0) |

## Reverbs (G_REVERB)

| id | name | params (default, min..max) |
|---|---|---|
| 1900 | Room _[Room Reverb]_ | Time (4.6, 0.0..10.0), Tone (7.8, 0.0..10.0), Mix (3.5, 0.0..10.0) |
| 1901 | Hall _[Hall Reverb]_ | Time (3.0, 0.0..10.0), Tone (7.0, 0.0..10.0), Mix (2.2, 0.0..10.0) |
| 1902 | Plate _[Plate Reverb]_ | Time (5.0, 0.0..10.0), Tone (8.6, 0.0..10.0), Mix (2.9, 0.0..10.0) |
| 1903 | Mod Reverb _[Modulated Reverb]_ | Time (7.8, 0.0..10.0), Tone (5.7, 0.0..10.0), Mod Rate (3.9, 0.0..10.0), Mod Depth (4.2, 0.0..10.0), Mix (2.9, 0.0..10.0) |
| 1904 | Chicken Reverb _[Chicken Reverb]_ | Dwell (6.2, 0.0..10.0), Tone (7.4, 0.0..10.0), Mix (2.9, 0.0..10.0) |
| 1905 | Cave _[Cave Reverb]_ | Time (5.0, 0.0..10.0), Tone (7.0, 0.0..10.0), Mix (2.2, 0.0..10.0) |

## Level/boost (G_LEVEL)

| id | name | params (default, min..max) |
|---|---|---|
| 2000 | Level _[Level Control]_ |  |

## Amp and cab model selection (measured)

For 1500 (AMP+CAB), 1501 (AMP only), 1502 (CAB only) the first float picks the model:

- amp model float = model number / 99 (examples: JCM2000 DSL100W Higain 0.5455,
  AC30 Clean 0.9898, AC30 Drive 1.0, 65 Deluxe Reverb Clean 0.3434,
  Mesa California Triple Rec Higain 0.7273)
- cab model float = (model number - 1) / 72 (examples: 65 Deluxe 112 0.0972,
  1960A 0.2083, AC30 212 0.3333)

Trailing float used as output level: NS/OD/COMP typically 0.9, reverb/EQ 0.9524 (= 20/21).
