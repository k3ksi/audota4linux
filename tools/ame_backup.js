#!/usr/bin/env node
// Back up every named preset on the AME-200 Pro: one .ame200pro file per slot
// plus an index.json summary. Restore any slot with: node ame_write.js FILE SLOT
// Usage: node ame_backup.js OUTDIR [FIRST LAST]   (defaults 0 199)
'use strict';
const fs = require('fs');
const path = require('path');
const { AmeDevice, parseBlob, sleep } = require('./protocol.js');

const outDir = process.argv[2];
const first = process.argv[3] !== undefined ? parseInt(process.argv[3], 10) : 0;
const last = process.argv[4] !== undefined ? parseInt(process.argv[4], 10) : 199;
if (!outDir) {
  console.error('usage: node ame_backup.js OUTDIR [FIRST LAST]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const dev = AmeDevice.open();
const index = [];
try {
  for (let slot = first; slot <= last; slot++) {
    let name = '';
    try { name = dev.presetName(slot); } catch (e) {}
    if (!name) continue;
    try {
      const blob = dev.readPresetBlob(slot);
      const p = parseBlob(blob);
      const file = `slot${String(slot).padStart(3, '0')}-${name.replace(/[^A-Za-z0-9 _+-]/g, '')}.ame200pro`;
      fs.writeFileSync(path.join(outDir, file), blob);
      index.push({ slot, name: p.name, bpm: p.bpm, effects: p.effectNum, file });
      console.error(`slot ${slot}: "${p.name}" -> ${file}`);
    } catch (e) {
      console.error(`slot ${slot}: "${name}" read failed: ${e.message}`);
    }
    sleep(60);
  }
} finally {
  dev.close();
}
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 1));
console.error(`${index.length} presets backed up in ${outDir}`);
