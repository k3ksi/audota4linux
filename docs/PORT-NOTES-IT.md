# AME-200 Pro Studio v1.3.0 - port Linux (Arch)

Port locale, senza emulazione: l'app Windows è Electron, quindi gira nativamente su Linux.

## Catena di estrazione (fatta)

```
Desktop/AUDOTA/AME-200 Pro Studio V1_3_0 Setup_WIN.zip
└── AME-200 Pro Studio 1.3.0 Setup.exe   (NSIS 3 Unicode, stub 407040 B, 7zz -tNSIS)
    └── $PLUGINSDIR/app-64.7z            (payload reale, 80.9 MB)
        └── app/  → Electron 31.7.3 + resources/app.asar (sorgente JS non minificata)
```

Estratto in `~/Desktop/AUDOTA/work/` (zip → nsis → app → asar).

## Cosa è il programma

- **Natura:** Electron 31.7.3 (Chromium 126, Node 20.18) + renderer Vue, build electron-vite.
- **Autore:** 2bhacker.com (name `ame-200-pro`, v1.3.0).
- **Unica dipendenza nativa:** `node-hid@3.1.2` → USB HID. I prebuild **Linux x64 glibc
  (hidraw e libusb) sono già inclusi** nel pacchetto: `prebuilds/HID_hidraw-linux-x64/`,
  richiede solo `libusb-1.0.so.0` + `libudev.so.1` (presenti su Arch) e glibc ≥ 2.17.
- **Codice dipendente da Windows:** nessuno. L'unico `process.platform` riguarda l'icona
  della finestra (`process.platform === "linux" ? { icon } : {}`); i percorsi utente usano
  `app.getPath("appData")` → `~/.config/app_config.json`, `~/.config/local_preset/`.
- **Nessun updater attivo** in `out/main/index.js` (c'è solo `resources/app-update.yml`,
  electron-updater non è fra le dipendenze): nessun telefono a casa madre.

## Protocollo USB (dal codice, `out/main/index.js`)

Frame HID in scrittura: `[0x00, len, <packet...>]`, pacchetti >63 B frammentati in chunk da 63 B.
In lettura il primo byte è la lunghezza valida del payload.

Packet:

```
AA 55 | len(u16 LE) | identify(u8) | function(u8) | data[len-2] | CRC16(u8 hi, u8 lo)
```

- `identify`: 11 = PC, 10 = BLE
- CRC16: tabella 256 entry, init 0, XOR finale 0xFFFF, byte MSB prima (`getCRC`)
- VID/PID: **0483:0004** (ST Microelectronics, modalità normale),
  **0483:5703** (modalità boot, usata per il firmware update; il file `AME-200.mr`
  da 2.1 MB viene scritto a blocchi con progresso %)
- Funzioni: ~60 comandi (preset save/load, BPM, FX on/off, EQ, drum/loop, IR,
  info versione, ecc.) implementati in `iUsb` (righe 1071–2100).

## Port: cosa è già pronto qui

| File | Ruolo |
|---|---|
| `dist/` | Electron 31.7.3 linux-x64 + `resources/app.asar` e `app.asar.unpacked` **originali, non modificati** |
| `launch-ame-200.sh` | avvio (`--no-sandbox`) |
| `99-audota-ame200.rules` | regola udev per `0483:0004` / `0483:5703` |
| `install.sh` | launcher in `~/.local/bin`, voce di menu, istruzioni udev |
| `ame-200-pro-studio.desktop` | voce di menu |

Verifiche fatte: `node-hid` si carica su Linux ed elenca i `/dev/hidraw*`; l'app si avvia,
il renderer si collega agli handler IPC (`get-fimware-version`, `get-local-preset-list`, …).

## Stato attuale (verificato con la pedaliera collegata)

- Permesso udev applicato: `/dev/hidraw11` → `crw-rw-rw-`
- Connessa, letto dal device: `get-device-version-info = "V1.3.2"`
- Girano `get-device-preset-list`, `get-device-setting`, `get-ir-list`, `get-gnr-list`,
  `get-current-preset` → letture complete da 30 slot (10 ADT + 20 IR)
- scorciatoia desktop fidata: `~/Desktop/AME-200 Pro Studio.desktop`

## File caricabili sulla pedaliera

- **ADT01-10** = slot capture, solo **`.gnr`** (formato MNRS di Mooer): container
  `magic 8B` + `size int32 LE` + chunk (`ID 4B` + `size int32 LE` + data); l'app estrae il
  chunk **`DATA`** e lo scrive crudo (cmd 56, frame 512 B, 200 ms per frame, slot 20+n)
- **IR01-20** = **`.wav`** (44.1k, 24 bit, 512 punti ufficiali; l'app decodifica a 44.1k,
  prende il canale 0, max 2048 campioni, float32) - rimozione con cmd 55 (`index` / `20+index`)
- I file **`.nam`** NON sono accettati: serve un `.gnr` (Mooer GE Labs) o esportare un IR
  dal NAM e caricarlo come `.wav`. Nome file: ASCII, max 15 caratteri

## Pulizia (fatta)

Rimossi ~433 MB di artefatti di estrazione: `work/zip`, `work/nsis`, `work/app`,
`electron-linux.zip`, archivio 7-zip. Conservati: zip originale, `work/asar` (sorgente JS
estratto, utile per altra RE) e questa cartella.

## Da fare (2 comandi + test con pedaliera)

```bash
sudo cp ~/audota-studio-port/99-audota-ame200.rules /etc/udev/rules.d/99-audota-ame200.rules
sudo udevadm control --reload-rules && sudo udevadm trigger
# staccare/riattaccare la pedaliera
bash ~/audota-studio-port/install.sh
ame-200-pro-studio
```

Verifica rapida dei permessi (pedaliera attaccata):

```bash
ls -l /dev/hidraw*; getfacl /dev/hidrawN | grep andrea
```

## Limiti noti / da testare

- `productName` risulta `undefined` con il backend hidraw: irrilevante, l'app riconosce il
  device da VID/PID.
- Test completo (preset, firmware update in modalità boot) ESEGUITO il 2026-12-12 su pedaliera
  reale: preset OK e firmware V1.3.2 → V1.3.8 scritto interamente (vedi `firmware-recovery/`).
- `--no-sandbox`: su Arch `kernel.unprivileged_userns_clone=1`, quindi si può omettere;
  in quel caso serve `sudo chown root:root dist/chrome-sandbox && sudo chmod 4755 dist/chrome-sandbox`.
- Aggiornamenti firmware: il flusso è 0483:5703 → writing da `AME-200.mr`; TESTATO e funzionante
  con `firmware-recovery/flash_firmware.py` (libusb/hidapi, non hidraw — vedi il README lì dentro).
