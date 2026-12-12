# Firmware update / recovery (boot mode `0483:5703`)

Flashing the AME-200 Pro from Linux, verified on hardware on 2026-12-12:
firmware **V1.3.2 → V1.3.8** written chunk by chunk (4193/4193 ACKs), pedal
rebooted into normal mode, user presets intact.

## Files

- `flash_firmware.py` — updater/recovery tool (libusb via `hidapi`).
- `verify.js` — post-flash sanity checks through `tools/protocol.js`
  (firmware version via cmd 135, preset names, 852-byte preset blob read).

## Prerequisites

1. The repo's udev rules installed (access to both `0483:0004` and `0483:5703`).
2. A Python venv with hidapi:

   ```bash
   python3 -m venv .venv && .venv/bin/pip install hidapi
   ```

3. The firmware image `AME-200.mr` (~2.1 MB, `Mooer_TAG` container). It is
   vendor material bundled with the official AME-200 Pro Studio app, so it is
   **not committed here** (`dist/` is gitignored). By default the tool looks
   for it at `../dist/resources/app.asar.unpacked/resources/AME-200.mr` (the
   ported app in this repo); override with `--mr=/path/to/AME-200.mr`. The
   bundled image is SHA256-gated (`2c872c82…d6e5bd`, the one shipped with
   Studio v1.3.8); custom `--mr` files are hashed and logged but not gated.

## Usage

```bash
.venv/bin/python flash_firmware.py --probe   # enter boot mode, read bootloader ID, write nothing
.venv/bin/python flash_firmware.py           # full update (erase → write → exit)
node verify.js                               # afterwards: version + presets sanity check
```

The tool is idempotent: if a flash is interrupted the pedal may stay in boot
mode — just run it again (it skips the boot-entry step when already at
`5703`). Never unplug or power off the pedal mid-write. The bootloader lives
in a separate flash region, so failed writes cannot brick it beyond "stuck in
boot mode", which a re-flash recovers from.

## Protocol summary (verified against the real pedal)

- **Boot entry** (from normal mode `0483:0004`): PC frame `identify=11,
  fn=136, data=[1]` — the official app's `toggle-device-status`. The pedal
  re-enumerates as `0483:5703` within ~2 s and answers the version query
  (`fn=0`) with the bootloader identity (`AME-200pro`, `V1.0.0`).
- **Frame**: `AA 55 | len u16LE | fn | data… | CRC16(hi,lo)`, CRC over
  `len+data` (table in `tools/protocol.js`). Boot-mode frames carry no
  identify byte; normal-mode PC frames start with `identify=11`.
- **Erase** (image `VERSION == 0`): `fn=2` + 4-byte `UPDATE_ADDR`
  (`03 00 00 00`); ACK `fn=3 status=1` after ~8 s.
- **Write**: per 512-byte chunk, `fn=4` (block 0, application) / `fn=6`
  (block 1, model library), payload `[page u16 BE][chunk]` with
  `page = START_PAGE + chunk index`; wait for ACK `fn=5`/`fn=7` with
  `status=1` **before sending the next chunk**. A 521-byte write frame is
  carried in 9 HID reports.
- **Exit**: `fn=255 data=[0]` → the pedal reboots into application mode.

## The hidraw chunking pitfall (why libusb/hidapi)

On Linux `/dev/hidrawN`, each write buffer is `[report-id][payload…]`, while
the official wire format (what node-hid sends on Windows/macOS, report ID
stripped) is `[len][≤63 payload bytes]` per report. With the `[0x00][len]`
hidraw prefix only **62** payload bytes fit per report — chunking at 63 and
copying into offset 2 of a 64-byte buffer silently drops the last byte of
every full report. Single-frame commands (version query, erase) stay intact,
which makes the bug look like a bootloader/timing problem: the first
multi-frame packet (a 521-byte firmware chunk) arrives corrupted, gets no
ACK, and the pedal resets into the old firmware. Fixed in `tools/protocol.js`
by chunking at 62; `flash_firmware.py` avoids the ambiguity entirely by using
`hidapi`/libusb with byte-exact `[len][chunk ≤ 63][zero pad to 64]` reports.

## Reference

The same Mooer-family boot contract (`.mr` container, `0483:5703`,
erase/write/exit frames) is documented by the third-party project
[w1ne/fb200-tools](https://github.com/w1ne/fb200-tools)
(`docs/PROTOCOL.md` §8, `docs/FIRMWARE_FORMAT.md`). No vendor or third-party
material is vendored in this directory; local extraction artifacts are
gitignored (see `.gitignore` here).