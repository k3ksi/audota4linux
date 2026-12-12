'use strict';
// verify.js — verifica post-flash: stato USB, versione firmware (cmd 135), preset
const { AmeDevice, packPacket } = require(process.env.HOME + '/audota4linux/tools/protocol.js');

function dumpFor(d, ms) {
  const t0 = Date.now();
  const evs = [];
  while (Date.now() - t0 < ms) {
    const r = d.readReport();
    if (r) {
      d.rx = Buffer.concat([d.rx, r.subarray(1, 1 + r[0])]);
      let ev;
      while ((ev = d.tryParse())) evs.push(ev);
    }
  }
  return evs;
}

const d = AmeDevice.open();
console.log('device aperto:', d.path);

// 1) query versione firmware (cmd 135, come ipcUsbGetDeviceInfo dell'app ufficiale)
d.writePacket(packPacket(135, []));
const evs = dumpFor(d, 2500);
if (evs.length === 0) console.log('cmd 135: nessuna risposta');
for (const ev of evs) {
  const txt = Buffer.from(ev.data).toString('latin1').replace(/\0+.*$/s, '');
  console.log(`cmd 135 → identify=${ev.identify} fn=${ev.func} data="${txt}" (raw=${Buffer.from(ev.data).toString('hex')})`);
}

// 2) lettura preset (prova che la modalità normale funziona a pieno titolo)
for (const slot of [0, 1, 2]) {
  try {
    console.log(`preset slot ${slot} =`, JSON.stringify(d.presetName(slot)));
  } catch (e) {
    console.log(`preset slot ${slot}: ERR ${e.message}`);
  }
}

// 3) blob preset 0 (852 byte) — integrità dei dati utente
try {
  const blob = d.readPresetBlob(0);
  console.log('readPresetBlob(0):', blob.length, 'byte, nome =', JSON.stringify(blob.subarray(0, 28).toString('ascii').split('\0')[0]));
} catch (e) {
  console.log('readPresetBlob(0): ERR', e.message);
}

d.close();
console.log('VERIFICA COMPLETATA');