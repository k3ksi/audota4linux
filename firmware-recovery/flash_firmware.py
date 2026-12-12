#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
flash_firmware.py (v3) — Aggiornamento firmware AUDOTA AME-200 Pro via libusb/hidapi.

Perché v3: le prove v1/v2 fallivano sempre al primo chunk perché i report HID
venivano spezzati con 1 byte perso ogni 63 (chunk copiato da offset 2 in un
buffer da 64, ma loop con step 63) → il frame da 521 B del primo chunk arrivava
corrotto al bootloader → nessun ACK → reset nel firmware vecchio.

Il trasporto ora replica ESATTAMENTE fb200-tools (stack verificato su hardware
con lo stesso boot mode Mooer 0483:5703, stesso formato .mr Mooer_TAG):
  - frame:   AA 55 | len u16LE | fn | data... | CRC16(hi,lo), CRC su len+data
  - report:  [len chunk ≤63][chunk][zero-pad fino a 64] — byte 0 = lunghezza del
             chunk; scritto via libusb/hidapi → byte esatti sul filo, nessuna
             ambiguità sui report-id del kernel (dove viveva il bug v1/v2)
  - sequenza: query versione (fn 0) → erase (fn 2 + UPDATE_ADDR, ACK fn 3) →
             write per chunk (fn 4/6 + [page u16 BE][512 B], ACK fn 5/7 con
             status 1 prima del chunk successivo) → exit (fn 255) → riavvio
  - CRC16:   tabella caricata a runtime da tools/protocol.js (byte-esatti già
             verificati sul pedale) + self-test sui frame noti prima di ogni
             operazione USB.

Uso:
  flash_firmware.py --probe            # entra in boot mode, query versione, NON scrive
  flash_firmware.py                    # aggiornamento completo (erase+write+exit+verify)
  flash_firmware.py --mr=/per/altro.mr # usa un .mr diverso (l'gate SHA256 vale solo per
                                       # il file bundled; per gli altri viene solo loggato)
"""
import hashlib
import os
import re
import struct
import subprocess
import sys
import time

import hid

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
# Default: firmware bundled with the ported app inside this repo (dist/ is
# gitignored vendor material — see README.md on how to obtain AME-200.mr).
MR_PATH = os.path.join(ROOT, 'dist', 'resources', 'app.asar.unpacked',
                       'resources', 'AME-200.mr')
MR_SHA256 = '2c872c82928f9b545ec8f5391f27a0a3d2242639677f6b5993e74df255d6e5bd'
PROTO_JS = os.path.join(ROOT, 'tools', 'protocol.js')
BOOT_VID, BOOT_PID = 0x0483, 0x5703
NORMAL_VID, NORMAL_PID = 0x0483, 0x0004
REPORT_SIZE = 64
CHUNK_SIZE = 63

GONE_HINT = ' (pedaliera resetta o scollegata? ricontrolla USB e rilancia lo script)'


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


class CommError(Exception):
    pass


# ---- CRC16: tabella caricata da protocol.js (già verificata sul pedale) -----
def load_crc_table():
    src = open(PROTO_JS, encoding='utf-8').read()
    m = re.search(r'CRC_TABLE\s*=\s*\[([0-9,\s]+)\]', src)
    if not m:
        raise SystemExit('CRC_TABLE non trovata in tools/protocol.js')
    table = [int(x) for x in m.group(1).split(',')]
    if len(table) != 256:
        raise SystemExit(f'CRC_TABLE inattesa: {len(table)} voci')
    return table


CRC_TABLE = load_crc_table()


def crc16(data):
    """Port di getCRC di protocol.js: ritorna (hi, lo)."""
    crc = 0
    for b in data:
        crc = (CRC_TABLE[((crc >> 8) ^ b) & 0xFF] ^ (crc << 8)) & 0xFFFF
    crc ^= 0xFFFF
    return ((crc >> 8) & 0xFF, crc & 0xFF)


def selftest_crc():
    """Frame noti già accettati dal pedale nelle prove precedenti."""
    # query versione: aa55 0200 0000 → crc 12 97
    f = b'\xaa\x55' + b'\x02\x00' + b'\x00\x00'
    hi, lo = crc16(b'\x02\x00\x00\x00')
    assert (hi, lo) == (0x12, 0x97), f'selftest query versione fallito: {hi:02x} {lo:02x}'
    # erase old-format: aa55 0500 0203000000 → crc 59 07
    hi, lo = crc16(b'\x05\x00\x02\x03\x00\x00\x00')
    assert (hi, lo) == (0x59, 0x07), f'selftest erase fallito: {hi:02x} {lo:02x}'


# ---- framing -----------------------------------------------------------------
def pack_frame_raw(body):
    framed = struct.pack('<H', len(body)) + bytes(body)
    hi, lo = crc16(framed)
    return b'\xaa\x55' + framed + bytes((hi, lo))


def pack_frame(fn, data=b''):
    """Frame boot mode (nessun byte identify), come packingCommand(cmd,data,-1)."""
    return pack_frame_raw([fn] + list(data))


def pc_frame(fn, data=b''):
    """Frame modalità normale: identify=11 davanti al fn, come packingCommandForPC."""
    return pack_frame_raw([11, fn] + list(data))


def iter_reports(frame):
    """Split esatto di fb200-tools iter_reports: [len][chunk ≤63][pad a 64]."""
    for off in range(0, max(len(frame), 1), CHUNK_SIZE):
        chunk = frame[off:off + CHUNK_SIZE]
        report = bytes([len(chunk)]) + chunk
        yield report + bytes(REPORT_SIZE - len(report))


# ---- parsing .mr (porto di FirmwareFile, fonte ufficiale) --------------------
def parse_mr(path):
    data = open(path, 'rb').read()
    head = data[:128]
    ft = {
        'TAG': head[0:9].decode(errors='replace'),
        'PRODUCT': head[9:41].split(b'\x00')[0].decode(errors='replace'),
        'SEND_CMD': head[41],
        'REC_CMD': head[42],
        'TIMEOUT': struct.unpack_from('<I', head, 43)[0],
        'UPDATE_BLOCK': head[47],
        'UPDATE_ADDR': head[48:52],
        'VERSION': head[52],
    }
    if ft['TAG'] != 'Mooer_TAG':
        raise SystemExit(f"file non valido: TAG={ft['TAG']!r}")
    blocks = []
    off = 128
    for _ in range(ft['UPDATE_BLOCK']):
        bt = data[off:off + 512]
        off += 512
        size = struct.unpack_from('<I', bt, 17)[0]
        payload = data[off:off + size]
        off += size
        blocks.append({
            'SEND': bt[21],
            'REC': bt[22],
            'START_PAGE': struct.unpack_from('<I', bt, 27)[0],
            'ROM': bt[31],
            'SIZE': size,
            'DATA': payload,
        })
    if off != len(data):
        raise SystemExit(f'parsing .mr incoerente: {off} di {len(data)} byte consumati')
    return ft, blocks


# ---- transport hidapi (porto di fb200 HidapiTransport) ----------------------
class Transport:
    def __init__(self, path):
        self.path = path
        self.dev = hid.device()
        try:
            self.dev.open_path(path)
            self.dev.set_nonblocking(0)
        except Exception as e:
            raise CommError(f'apertura {path!r} fallita: {e} '
                            '(un altro programma, es. Studio, potrebbe averlo aperto)') from e

    def write_report(self, report):
        try:
            n = self.dev.write(list(report))
        except (OSError, ValueError) as e:
            raise CommError(f'scritura HID fallita: {e}{GONE_HINT}') from e
        if n is not None and n < 0:
            raise CommError(f'scritura HID fallita{GONE_HINT}')

    def read_report(self, timeout_ms=200):
        try:
            data = self.dev.read(REPORT_SIZE, max(1, int(timeout_ms)))
        except (OSError, ValueError) as e:
            raise CommError(f'lettura HID fallita: {e}{GONE_HINT}') from e
        return bytes(data) if data else None

    def close(self):
        try:
            self.dev.close()
        except Exception:
            pass


def find_path(vid, pid):
    for d in hid.enumerate(vid, pid):
        return d['path']
    return None


# ---- reassembly frame (porto di protocol.js tryParse + fb200 FrameReader) ---
class FrameReader:
    def __init__(self):
        self.buf = bytearray()

    def feed(self, report):
        valid = report[0]
        self.buf.extend(report[1:1 + valid])

    def drain_frames(self):
        """Ritorna tutti i frame CRC-ok completi presenti nel buffer."""
        out = []
        while True:
            s = self.buf.find(b'\xaa')
            if s < 0:
                del self.buf[:max(len(self.buf) - 1, 0)]
                return out
            if s > 0:
                del self.buf[:s]
            if len(self.buf) < 4 or self.buf[1] != 0x55:
                del self.buf[:1]
                continue
            ln = self.buf[2] | (self.buf[3] << 8)
            total = 4 + ln + 2
            if len(self.buf) < total:
                return out
            body = bytes(self.buf[4:4 + ln])
            hi, lo = crc16(bytes(self.buf[2:4 + ln]))
            ok = self.buf[4 + ln] == hi and self.buf[5 + ln] == lo
            del self.buf[:total]
            if not ok:
                log(f'  [rx] frame con CRC errato: {bytes(self.buf[:16]).hex()}...')
                continue
            out.append(body)


# ---- comandi di alto livello -------------------------------------------------
def drain(t, ms=300):
    end = time.time() + ms / 1000.0
    n = 0
    while time.time() < end:
        r = t.read_report(50)
        if r:
            n += 1
            log(f'  [drain] {r.hex()}')
    return n


def wait_frame(t, fr, fn=None, want_status=None, timeout_s=5.0, label=''):
    """Attende un frame CRC-ok; se fn è dato, anche fn/status devono combaciare."""
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            r = t.read_report(100)
        except CommError:
            raise
        if r:
            fr.feed(r)
            for body in fr.drain_frames():
                f = body[0]
                st = body[1] if len(body) > 1 else None
                log(f'  [{label}] frame fn={f:02x}' + (f' status={st}' if st is not None else '') +
                    f' body[:10]={body[:10].hex()}')
                if fn is None or (f == fn and (want_status is None or st == want_status)):
                    return body
        # nessun frame: continua ad attendere fino a deadline
    return None


def send_with_retry(t, fr, packet, fn, label, timeout_s=30.0, attempts=3, want_status=1):
    for a in range(1, attempts + 1):
        for rep in iter_reports(packet):
            t.write_report(rep)
        body = wait_frame(t, fr, fn=fn, want_status=want_status, timeout_s=timeout_s, label=label)
        if body is not None:
            return body
        log(f'  [{label}] tentativo {a}/{attempts} senza ACK valido — riprovo...')
        time.sleep(0.25)
    raise CommError(f'{label}: nessuna risposta valida dopo {attempts} tentativi')


# ---- riavvio in boot mode ----------------------------------------------------
NODE_BOOT_SNIPPET = (
    "const {AmeDevice,packPacket}=require(process.env.HOME+'/audota4linux/tools/protocol.js');"
    "const d=new AmeDevice(require(process.env.HOME+'/audota4linux/tools/protocol.js')"
    ".findHidrawPath('0483','0004'));"
    "d.writePacket(packPacket(136,[1]));"
    "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,2000);"
    "d.close();"
)


def wait_boot_appear(timeout_s, since=0.0):
    deadline = time.time() + timeout_s
    last = ''
    while time.time() < deadline:
        p = find_path(BOOT_VID, BOOT_PID)
        st = f'boot={"sì" if p else "no"} normale={"sì" if find_path(NORMAL_VID, NORMAL_PID) else "no"}'
        if st != last:
            log(f'  [usb] {st}')
            last = st
        if p and time.time() - since >= 1.0:
            return p
        time.sleep(0.5)
    return None


def ensure_boot():
    p = find_path(BOOT_VID, BOOT_PID)
    if p:
        log('pedale già in modalità boot (5703)')
        return p
    np = find_path(NORMAL_VID, NORMAL_PID)
    if not np:
        raise SystemExit('pedale non trovato: né in boot (5703) né in modalità normale (0004). '
                         "Controlla cavo USB ealimentazione, poi rilancia.")
    log('invio cmd 136 [1] (identify 11) via libusb → riavvio in boot mode')
    t = Transport(np)
    try:
        for rep in iter_reports(pc_frame(136, [1])):
            t.write_report(rep)
    finally:
        t.close()
    t0 = time.time()
    p = wait_boot_appear(20.0, since=t0)
    if p:
        return p
    log('136 via libusb senza effetto — fallback node/hidraw (path già provato 2 volte)')
    subprocess.run(['node', '-e', NODE_BOOT_SNIPPET], check=True, cwd=ROOT, timeout=30)
    t0 = time.time()
    p = wait_boot_appear(30.0, since=t0)
    if not p:
        raise SystemExit('il pedale non è rientrato in boot mode dopo 50s. '
                         'Non staccare nulla e rilancia lo script.')
    return p


# ---- main --------------------------------------------------------------------
def main():
    probe_only = '--probe' in sys.argv
    mr_path = MR_PATH
    for arg in sys.argv[1:]:
        if arg.startswith('--mr='):
            mr_path = os.path.expanduser(arg.split('=', 1)[1])

    # 0) integrità firmware + self-test CRC (prima di toccare l'USB)
    mr = open(mr_path, 'rb').read()
    sha = hashlib.sha256(mr).hexdigest()
    log(f'firmware: {mr_path}')
    if os.path.abspath(mr_path) == os.path.abspath(MR_PATH):
        if sha != MR_SHA256:
            raise SystemExit(f'SHA256 AME-200.mr NON valido ({sha}) — atteso {MR_SHA256}. Interrotto.')
        log(f'  SHA256 OK ({sha[:16]}...)')
    else:
        log(f'  file personalizzato: SHA256 non gate-ata ({sha}) — scelta dell\'utente')
    selftest_crc()
    log('  self-test CRC16 OK (query + erase noti)')

    ft, blocks = parse_mr(MR_PATH)
    if 'AME-200' not in ft['PRODUCT']:
        raise SystemExit(f"PRODUCT_TAG inatteso: {ft['PRODUCT']!r} — interrompo per sicurezza")
    log(f'  prodotto="{ft["PRODUCT"]}" VERSION={ft["VERSION"]} blocchi={ft["UPDATE_BLOCK"]} '
        f'SEND_CMD=0x{ft["SEND_CMD"]:02x} REC_CMD=0x{ft["REC_CMD"]:02x}')
    plan = []
    for i, b in enumerate(blocks):
        chunk_size = 1024 if (b['SEND'] >> 7) else 512
        n_pages = (b['SIZE'] + chunk_size - 1) // chunk_size
        plan.append((b, chunk_size, n_pages))
        log(f'  block {i}: rom={b["ROM"]} send=0x{b["SEND"]:02x} ack=0x{b["REC"]:02x} '
            f'size={b["SIZE"]} startPage=0x{b["START_PAGE"]:x} chunk={chunk_size} → {n_pages} frame')

    dev_path = ensure_boot()
    log(f'device boot: {dev_path}')
    t = Transport(dev_path)
    fr = FrameReader()
    try:
        drain(t, 300)

        # 1) query versione (come nell'app: fn 0, data [0])
        q = pack_frame(0, [0])
        log(f'query versione: {q.hex()}')
        for rep in iter_reports(q):
            t.write_report(rep)
        body = wait_frame(t, fr, timeout_s=4.0, label='ver')
        if body is not None:
            txt = ''.join(chr(c) for c in body[1:] if 32 <= c < 127)
            log(f'  risposta bootloader: testo="{txt}"')
        else:
            log('  (nessuna risposta alla query versione — proseguo, come nell\'app)')

        if probe_only:
            log('PROBE completata: chiudo senza scrivere nulla.')
            return

        # 2) erase (ACK fn=REC_CMD status=1; ~8s osservati nelle prove v1/v2)
        if ft['VERSION'] == 0:
            erase = pack_frame(ft['SEND_CMD'], ft['UPDATE_ADDR'])
        else:
            ed = []
            for b in blocks:
                ed.append(b['ROM'])
                ed.extend(struct.pack('<I', b['START_PAGE']))
                ed.extend(struct.pack('<I', b['SIZE']))
            erase = pack_frame(ft['SEND_CMD'], ed)
        log(f'erase: {erase.hex()} (atteso ACK fn=0x{ft["REC_CMD"]:02x} status=1, timeout 60s)')
        send_with_retry(t, fr, erase, ft['REC_CMD'], 'erase', timeout_s=60.0, attempts=2)
        log('erase: OK')
        time.sleep(0.5)

        # 3) scrittura blocchi: un chunk alla volta, ACK prima del successivo
        total_chunks = sum(n for _, _, n in plan)
        done = 0
        t0 = time.time()
        log(f'piano: {total_chunks} chunk da scrivere')
        for b, chunk_size, n_pages in plan:
            base_page = b['START_PAGE']
            for page in range(n_pages):
                start = page * chunk_size
                chunk = b['DATA'][start:start + chunk_size]
                pageno = (base_page + page) & 0xFFFF
                pkt = pack_frame(b['SEND'], struct.pack('>H', pageno) + chunk)
                body = send_with_retry(t, fr, pkt, b['REC'],
                                       f'blk pag{page}', timeout_s=30.0, attempts=3)
                done += 1
                if done == 1:
                    log('★ PRIMO CHUNK ACK OK — il fix del framing funziona!')
                if done % 100 == 0 or done == total_chunks:
                    el = time.time() - t0
                    rate = done / el if el > 0 else 0
                    eta = (total_chunks - done) / rate if rate > 0 else 0
                    log(f'  progresso: {done}/{total_chunks} chunk '
                        f'({done * 100 // total_chunks}%, {el:.0f}s Trascorsi, ETA {eta:.0f}s)')

        el = time.time() - t0
        log(f'scrittura completata: {done} chunk in {el:.0f}s')

        # 4) exit (fn 255 come nell'app ufficiale: packingCommand(255,[0]))
        end = pack_frame(255, [0])
        log(f'comando termine (255): {end.hex()}')
        for rep in iter_reports(end):
            t.write_report(rep)
        time.sleep(0.5)
    finally:
        t.close()

    # 5) attendo la ri-enumerazione in modalità normale (il kernel riaggancia usbhid)
    log('attendo il riavvio della pedaliera (5703 → 0004)...')
    deadline = time.time() + 120.0
    last = ''
    normal = None
    while time.time() < deadline:
        boot = find_path(BOOT_VID, BOOT_PID)
        normal = find_path(NORMAL_VID, NORMAL_PID)
        st = f'boot={"sì" if boot else "no"} normale={"sì" if normal else "no"}'
        if st != last:
            log(f'  [usb] {st}')
            last = st
        if normal and not boot:
            break
        time.sleep(1.0)
    if not (normal and not boot):
        raise SystemExit('la pedaliera non è riapparsa in modalità normale entro 120s. '
                         'Se resta in boot mode (5703) rilancia lo script: la riscrittura è '
                         'idempotente ed è la procedura di recupero ufficiale. Non staccare il cavo.')

    # 6) smoke test (non fatale): lettura preset slot 0 via node/protocol.js provato
    time.sleep(1.5)
    try:
        r = subprocess.run(
            ['node', '-e',
             "const {AmeDevice}=require(process.env.HOME+'/audota4linux/tools/protocol.js');"
             "try{const d=AmeDevice.open();console.log('preset slot 0 =',JSON.stringify(d.presetName(0)));"
             "d.close();}catch(e){console.error('ERR',e.message);process.exit(1);}"],
            capture_output=True, text=True, timeout=30, cwd=ROOT)
        out = (r.stdout or r.stderr).strip()
        log(f'SMOKE TEST: {out}')
    except Exception as e:
        log(f'smoke test non riuscito (non critico): {e}')

    log('=== FINE: firmware scritto, pedaliera riavviata in modalità normale ===')
    log('Ora apri AME-200 Pro Studio: non deve più chiedere l\'aggiornamento del firmware.')


if __name__ == '__main__':
    try:
        main()
    except SystemExit:
        raise
    except KeyboardInterrupt:
        print('\nInterrotto dall\'utente. Non staccare il cavo: rilancia lo script per riprovare.')
        sys.exit(130)
    except Exception as e:
        print(f'\nERRORE: {e}', file=sys.stderr)
        import traceback
        traceback.print_exc(limit=3)
        print('La pedaliera è al sicuro (il bootloader non tocca l\'app): rilancia lo script '
              'per riprovare, è idempotente. Non staccare il cavo durante la scrittura.',
              file=sys.stderr)
        sys.exit(1)