# AME-200 Pro USB protocol (reverse engineered, verified)

Sources: JavaScript of the official AME-200 Pro Studio v1.3.0 (Electron app, the
main process implements the whole protocol in plain JS, no native layer beyond
node-hid), cross-checked against live traffic with a real pedal.

## Device

- USB HID. Normal mode: VID:PID `0483:0004` (STMicroelectronics).
  Boot/DFU mode (firmware update): `0483:5703`.
- On Linux it appears as `/dev/hidrawN`; find the right node with
  `tools/protocol.js:findHidrawPath()` or by checking the sysfs parent for the
  vendor:product pair.
- Only one program can talk to the device at a time: close the Studio app
  before using the CLI tools.

## Report framing

The protocol multiplexes variable length packets over fixed 64-byte HID reports.

Writing (host to device), one HID report per frame:

```
[0x00, payload_len (1 byte), up to 63 payload bytes]
```

A packet longer than 63 bytes is split into consecutive 63-byte frames, each in
its own report.

Reading (device to host): each 64-byte input report starts with a byte holding
the number of valid payload bytes in that report; the payload bytes continue
right after it. Concatenate payloads and parse packets from the stream.

## Packet

```
AA 55 | len (u16 LE) | identify (u8) | function (u8) | data (len-2 bytes) | CRC16 (hi, lo)
```

- `len` counts `identify` + `function` + `data` (it does not count the header
  marker, itself, or the CRC).
- `identify`: 11 = PC (USB), 10 = BLE.
- CRC16: table-driven (256-entry table, extracted from the Studio sources and
  embedded in `tools/protocol.js`), init 0, final XOR 0xFFFF, most significant
  byte transmitted first. Computed over `len` + `identify` + `function` + `data`
  (everything after the `AA 55` marker, up to and including data).

## Command set (subset used by these tools)

| function | name | data | reply |
|---|---|---|---|
| 1 | save preset | `[slot, name padded to 28 ASCII bytes]` | 1 (echoes slot + name) |
| 2 | set current preset | `[slot]` | 2 |
| 4 | add effect to current preset | 68-byte effect struct (below) | 4 |
| 5 | effect on/off | `[chainIndex, 0/1]` | 5 |
| 6 | delete effect | `[chainIndex]` (deleting 0 repeatedly clears the chain) | 6 |
| 8 | set one parameter | `[chainIndex, paramIndex, 0, 0, float32 LE]` | 8 |
| 37 | set preset BPM | `[float32 LE, normalized: (bpm-40)/220]` | 37 |
| 42 | reset | `[0]` | - |
| 67 | pedal lock/unlock | `[0 lock / 1 unlock]` | 67 |
| 129 | read preset | `[slot]` | **45**: data[4:] = 852-byte preset blob |
| 131 | preset name of slot | `[slot]` | **47**: data[1:] = name bytes (strip zeros) |
| 136 | connection toggle | `[1]` | 136 |

The device has 200 preset slots (function 131/47 enumerates the named ones).
Live preset editing works on the slot selected with function 2.

Bulk import (`59`, 14 frames of ~600 B) is sent by Studio to restore a whole
blob, but over raw hidraw it is unreliable on the desktop driver: the device
often never answers with function 65. The proven path for writing a preset is
the live command sequence: `2`, then `6` repeatedly to clear the old chain,
then `4` per effect, `37`, `1`, and a `129` readback to verify. Wait about
200-250 ms between commands.

## Preset blob (852 bytes, also the Studio `.ame200pro` file format)

| offset | size | meaning |
|---|---|---|
| 0 | 28 | preset name, ASCII, zero padded |
| 28 | 4 | BPM, float32 LE, normalized `(bpm - 40) / 220` |
| 32 | 1 | effect count in the chain (max 12) |
| 36 | 12 x 68 | effect slots, in chain order, see below |

Effect slot (68 bytes):

| offset | size | meaning |
|---|---|---|
| 0 | 2 | effect id (u16 LE, the FxIndex value, see docs/FX.md) |
| 2 | 1 | parameter count |
| 3 | 1 | on/off (1/0) |
| 4 | 1 | sub mode (pedal specific, often 0 or 1) |
| 5 | 3 | padding |
| 8 | 60 | 15 float32 LE parameters, normalized 0..1 |

Parameter normalization: stored value = UI value / 10 (UI knobs go 0..10).
Amp/cab model slots store an index instead: amp float = model number / 99,
cab float = (model number - 1) / 72, examples in docs/FX.md.
The trailing float of some blocks is an output level: NS/OD/COMP commonly
0.9, reverb/EQ 0.9524 (= 20/21).

## Other file types

- Capture slots (ADT) take `.gnr` files (Mooer MNRS container: 8-byte magic,
  int32 LE size, then chunks with 4-byte ID + int32 LE size + data; the app
  extracts the `DATA` chunk and streams it raw, function 56, 512-byte frames,
  200 ms apart).
- IR slots take `.wav` (44.1 kHz, 24 bit, 512 points official spec; decoded to
  float32, channel 0, max 2048 samples). `.nam` files are not accepted.
- Firmware update runs in boot mode (`0483:5703`) writing an `AME-200.mr` file
  in blocks with percent progress. Untested territory: back up first.
