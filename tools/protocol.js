'use strict';
// AUDOTA4Linux: USB HID protocol library for the Audota AME-200 Pro.
// Zero dependencies: plain fs access to /dev/hidrawN (permissions come from
// udev/99-audota-ame200.rules). Framing and packet layout verified against
// the official Studio 1.3.0 JavaScript sources and against a real pedal.

const fs = require('fs');

// CRC16 table extracted from AME-200 Pro Studio out/main/index.js (CRC_TABLE)
const CRC_TABLE = [0,4129,8258,12387,16516,20645,24774,28903,33032,37161,41290,45419,49548,53677,57806,61935,4657,528,12915,8786,21173,17044,29431,25302,37689,33560,45947,41818,54205,50076,62463,58334,9314,13379,1056,5121,25830,29895,17572,21637,42346,46411,34088,38153,58862,62927,50604,54669,13907,9842,5649,1584,30423,26358,22165,18100,46939,42874,38681,34616,63455,59390,55197,51132,18628,22757,26758,30887,2112,6241,10242,14371,51660,55789,59790,63919,35144,39273,43274,47403,23285,19156,31415,27286,6769,2640,14899,10770,56317,52188,64447,60318,39801,35672,47931,43802,27814,31879,19684,23749,11298,15363,3168,7233,60846,64911,52716,56781,44330,48395,36200,40265,32407,28342,24277,20212,15891,11826,7761,3696,65439,61374,57309,53244,48923,44858,40793,36728,37256,33193,45514,41451,53516,49453,61774,57711,4224,161,12482,8419,20484,16421,28742,24679,33721,37784,41979,46042,49981,54044,58239,62302,689,4752,8947,13010,16949,21012,25207,29270,46570,42443,38312,34185,62830,58703,54572,50445,13538,9411,5280,1153,29798,25671,21540,17413,42971,47098,34713,38840,59231,63358,50973,55100,9939,14066,1681,5808,26199,30326,17941,22068,55628,51565,63758,59695,39368,35305,47498,43435,22596,18533,30726,26663,6336,2273,14466,10403,52093,56156,60223,64286,35833,39896,43963,48026,19061,23124,27191,31254,2801,6864,10931,14994,64814,60687,56684,52557,48554,44427,40424,36297,31782,27655,23652,19525,15522,11395,7392,3265,61215,65342,53085,57212,44955,49082,36825,40952,28183,32310,20053,24180,11923,16050,3793,7920];

function getCRC(data) {
  let crc = 0;
  for (let i = 0; i < data.length; i++) {
    crc = (CRC_TABLE[(crc >> 8 ^ data[i]) & 255] ^ crc << 8) & 65535;
  }
  crc = crc ^ 65535;
  return [crc >> 8 & 255, crc & 255];
}

// Build one protocol packet: AA 55 | len(u16LE) | identify | func | data | CRC hi,lo
function packPacket(func, data = [], identify = 11) {
  const body = [identify, func, ...data];
  let buf = [body.length & 255, (body.length >> 8) & 255, ...body];
  const crc = getCRC(buf);
  return Buffer.from([0xaa, 0x55, ...buf, crc[0], crc[1]]);
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Find /dev/hidrawN whose sysfs parent has the given USB vendor:product
function findHidrawPath(vendor = '0483', product = '0004') {
  const base = '/sys/class/hidraw';
  for (const n of fs.readdirSync(base)) {
    let d = fs.realpathSync(base + '/' + n + '/device');
    while (d !== '/' && !fs.existsSync(d + '/idVendor')) {
      d = d.slice(0, d.lastIndexOf('/'));
    }
    if (fs.existsSync(d + '/idVendor') &&
        fs.readFileSync(d + '/idVendor').toString().trim() === vendor &&
        fs.readFileSync(d + '/idProduct').toString().trim() === product) {
      return '/dev/' + n;
    }
  }
  return null;
}

class AmeDevice {
  constructor(path) {
    this.path = path;
    this.fd = fs.openSync(path, fs.constants.O_RDWR | fs.constants.O_NONBLOCK);
    this.rx = Buffer.alloc(0);
  }
  static open() {
    const p = findHidrawPath();
    if (!p) {
      throw new Error('Audota AME-200 Pro (USB 0483:0004) not found. ' +
        'Connect it, make sure it is powered on, and close the Studio app ' +
        '(it monopolizes the device).');
    }
    return new AmeDevice(p);
  }
  close() { try { fs.closeSync(this.fd); } catch (e) {} }

  // HID report framing on hidraw: [report-id 0x00, payload_len, payload].
  // The 2-byte prefix leaves room for at most 62 payload bytes per 64-byte
  // report, so longer packets are split into reports of 62 bytes. The device
  // reassembles by scanning the report stream for AA 55, so the chunk size
  // only affects how many reports a packet takes.
  // NOTE: chunking at 63 (copying into offset 2 of a 64-byte buffer) silently
  // dropped the last byte of every full report, corrupting multi-frame
  // packets — that is what broke firmware flashing in boot mode.
  writePacket(packet) {
    if (packet.length === 0) return;
    for (let i = 0; i < packet.length; i += 62) {
      const frame = packet.subarray(i, i + 62);
      const report = Buffer.alloc(64);
      report[0] = 0x00;
      report[1] = frame.length;
      frame.copy(report, 2);
      fs.writeSync(this.fd, report);
      sleep(5);
    }
  }

  // Each 64-byte input report starts with the number of valid payload bytes.
  readReport() {
    const buf = Buffer.alloc(64);
    try {
      const n = fs.readSync(this.fd, buf, 0, 64, null);
      return n > 0 ? buf.subarray(0, n) : null;
    } catch (e) {
      if (e.code === 'EAGAIN' || e.code === 'EWOULDBLOCK') return null;
      throw e;
    }
  }

  tryParse() {
    for (;;) {
      const s = this.rx.indexOf(0xaa);
      if (s < 0) { this.rx = Buffer.alloc(0); return null; }
      if (s > 0) this.rx = this.rx.subarray(s);
      if (this.rx.length < 4 || this.rx[1] !== 0x55) { this.rx = this.rx.subarray(1); continue; }
      const len = this.rx.readUInt16LE(2);
      const total = 4 + len + 2;
      if (this.rx.length < total) return null;
      const crc = getCRC(this.rx.subarray(2, 4 + len));
      const ok = this.rx[4 + len] === crc[0] && this.rx[5 + len] === crc[1];
      const body = this.rx.subarray(4, 4 + len);
      this.rx = this.rx.subarray(total);
      if (!ok) continue;
      return { identify: body[0], func: body[1], data: body.subarray(2) };
    }
  }

  // Send a command and wait for the reply with function code expectFunc.
  ask(func, data, expectFunc, timeoutMs = 3000) {
    this.writePacket(packPacket(func, data));
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      this.rx = Buffer.concat([this.rx, (r => r ? r.subarray(1, 1 + r[0]) : Buffer.alloc(0))(this.readReport())]);
      const ev = this.tryParse();
      if (ev && ev.func === expectFunc) return ev;
      if (Date.now() >= deadline) throw new Error(`timeout waiting for reply (cmd ${func}, want fn ${expectFunc})`);
      sleep(2);
    }
  }

  // ---- commands (function codes confirmed against Studio sources) ----
  setCurrentPreset(idx) { this.writePacket(packPacket(2, [idx])); }
  readPresetBlob(idx) {
    const ev = this.ask(129, [idx], 45, 4000);
    return Buffer.from(ev.data.subarray(4)); // 852-byte preset blob
  }
  presetName(idx) {
    const ev = this.ask(131, [idx], 47);
    return [...ev.data.subarray(1)].filter(b => b !== 0).map(b => String.fromCharCode(b)).join('');
  }
  addEffect(struct68) { this.writePacket(packPacket(4, [...struct68])); }
  toggleEffect(idx, on) { this.writePacket(packPacket(5, [idx, on])); }
  deleteEffect(idx) { this.writePacket(packPacket(6, [idx])); }
  setParam(effectIdx, paramIdx, normalizedF32) {
    const b = Buffer.alloc(8);
    b.writeUInt8(effectIdx, 0); b.writeUInt8(paramIdx, 1);
    b.writeFloatLE(normalizedF32, 4);
    this.writePacket(packPacket(8, [...b]));
  }
  // Model selection, exactly as Studio does it (change-amp-mode / change-cab-mode).
  // Writing the same floats via addEffect stores identical bytes, but only these
  // commands make the firmware register the model (pedal display shows "Bypass" otherwise).
  changeAmpMode(effectIdx, struct68) { this.writePacket(packPacket(10, [effectIdx, 0, 0, 0, ...struct68])); }
  changeCabMode(effectIdx, paramIdx, normalizedF32) {
    const b = Buffer.alloc(8);
    b.writeUInt8(effectIdx, 0); b.writeUInt8(paramIdx, 1);
    b.writeFloatLE(normalizedF32, 4);
    this.writePacket(packPacket(11, [...b]));
  }
  setBpm(bpm) {
    const b = Buffer.alloc(4);
    b.writeFloatLE((bpm - 40) / 220, 0);
    this.writePacket(packPacket(37, [...b]));
  }
  savePreset(idx, name) {
    const nb = Buffer.alloc(28);
    nb.write(name, 0, 28, 'ascii');
    this.writePacket(packPacket(1, [idx, ...nb]));
  }
  setDeviceLock(state) { this.writePacket(packPacket(67, [state])); }
  reset() { this.writePacket(packPacket(42, [0])); }
}

// ---- preset blob (852 bytes, same as a Studio .ame200pro file) ----
const BLOB_SIZE = 852;

function parseBlob(buf) {
  if (buf.length !== BLOB_SIZE) throw new Error(`expected ${BLOB_SIZE} bytes, got ${buf.length}`);
  const name = buf.subarray(0, 28).toString('ascii').split('\0')[0];
  const bpm = Math.round(buf.readFloatLE(28) * 220 + 40);
  const effectNum = buf[32];
  const effects = [];
  for (let s = 0; s < 12; s++) {
    const o = 36 + s * 68;
    const id = buf.readUInt16LE(o);
    if (s >= effectNum || id === 0) continue;
    const paramNum = buf[o + 2];
    const raw = [];
    for (let p = 0; p < 15; p++) raw.push(buf.readFloatLE(o + 8 + p * 4));
    effects.push({ id, on: buf[o + 3], sub: buf[o + 4], paramNum,
                   params: raw.slice(0, paramNum), raw });
  }
  return { name, bpm, effectNum, effects };
}

// effect struct: id u16LE | paramNum u8 | on u8 | sub u8 | 3 pad | 15 x float32LE (normalized 0..1)
// If e.raw (15 floats) is present it is copied verbatim: trailing floats after
// paramNum matter (output levels, e.g. 0.9 for OD/NS/COMP, 0.9524 for reverb/EQ).
function buildEffectStruct(e) {
  const b = Buffer.alloc(68);
  b.writeUInt16LE(e.id, 0);
  b.writeUInt8(e.paramNum !== undefined ? e.paramNum : Math.min(e.params.length, 15), 2);
  b.writeUInt8(e.on === undefined ? 1 : e.on, 3);
  b.writeUInt8(e.sub || 0, 4);
  if (e.raw) {
    e.raw.slice(0, 15).forEach((v, i) => b.writeFloatLE(v, 8 + i * 4));
  } else {
    e.params.slice(0, 15).forEach((v, i) => b.writeFloatLE(v, 8 + i * 4));
  }
  return b;
}

function buildBlob(preset) {
  const b = Buffer.alloc(BLOB_SIZE);
  b.write(preset.name, 0, 28, 'ascii');
  b.writeFloatLE((preset.bpm - 40) / 220, 28);
  b.writeUInt8(preset.effects.length, 32);
  preset.effects.forEach((e, s) => buildEffectStruct(e).copy(b, 36 + s * 68));
  return b;
}

// Rebuild a preset slot with live commands (bulk import via cmd 59 is not
// reliable over raw hidraw). Sequence proven on real hardware:
// clear old chain -> add effects -> bpm -> save -> verify by readback.
function writePreset(dev, slot, preset, log = console.error) {
  dev.setCurrentPreset(slot); sleep(250);
  let existing;
  try { existing = parseBlob(dev.readPresetBlob(slot)); } catch (e) { existing = null; }
  if (existing && existing.effectNum > 0) {
    log(`clearing ${existing.effectNum} existing effects in slot ${slot}`);
    for (let k = 0; k < existing.effectNum; k++) {
      dev.deleteEffect(0); sleep(200);
    }
  }
  preset.effects.forEach((e, i) => {
    dev.addEffect(buildEffectStruct(e)); sleep(250);
    log(`slot ${slot}: added effect ${i} (id ${e.id})`);
  });
  // Register amp/cab models with the firmware the way Studio does (cmd 10 / cmd 11).
  preset.effects.forEach((e, i) => {
    const s = buildEffectStruct(e);
    const f = k => s.readFloatLE(8 + k * 4);
    if (e.id === 1500 || e.id === 1501) { dev.changeAmpMode(i, s); sleep(250); }
    if (e.id === 1500) { dev.changeCabMode(i, 7, f(7)); sleep(250); }
    if (e.id === 1502) { dev.changeCabMode(i, 0, f(0)); sleep(250); }
  });
  dev.setBpm(preset.bpm); sleep(250);
  dev.savePreset(slot, preset.name); sleep(250);
  const backBuf = dev.readPresetBlob(slot);
  const back = parseBlob(backBuf);
  let ok = back.name === preset.name && back.effectNum === preset.effects.length;
  if (ok) {
    for (let i = 0; i < preset.effects.length && ok; i++) {
      const a = buildEffectStruct(preset.effects[i]);
      const b = backBuf.subarray(36 + i * 68, 36 + (i + 1) * 68);
      ok = a.equals(b);
    }
  }
  log(`verify slot ${slot}: name="${back.name}" effects=${back.effectNum} bpm=${back.bpm} -> ${ok ? 'OK' : 'MISMATCH'}`);
  return { ok, back };
}

module.exports = { CRC_TABLE, getCRC, packPacket, findHidrawPath, AmeDevice,
                   parseBlob, buildBlob, buildEffectStruct, writePreset, BLOB_SIZE, sleep };
