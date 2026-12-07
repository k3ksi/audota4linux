#!/usr/bin/env node
// Read one preset from the AME-200 Pro and print it (optionally save the blob).
// Usage: node ame_read.js SLOT [out.ame200pro]
'use strict';
const fs = require('fs');
const path = require('path');
const { AmeDevice, parseBlob } = require('./protocol.js');

let fxNames = {};
try {
  for (const e of JSON.parse(fs.readFileSync(path.join(__dirname, 'fx.json')))) fxNames[e.id] = e.name;
} catch (e) {}

const slot = parseInt(process.argv[2], 10);
if (isNaN(slot)) {
  console.error('usage: node ame_read.js SLOT [out.ame200pro]');
  process.exit(1);
}

const dev = AmeDevice.open();
try {
  const blob = dev.readPresetBlob(slot);
  const p = parseBlob(blob);
  console.log(`slot ${slot}: "${p.name}"  bpm ${p.bpm}  effects ${p.effectNum}`);
  p.effects.forEach((e, i) => {
    const params = e.params.map(v => (v * 10).toFixed(2)).join(' ');
    console.log(`  [${i}] ${e.id} ${fxNames[e.id] || ''}${e.on ? '' : ' (off)'} sub=${e.sub} params(UI): ${params}`);
  });
  if (process.argv[3]) {
    fs.writeFileSync(process.argv[3], blob);
    console.log(`saved: ${process.argv[3]}`);
  }
} finally {
  dev.close();
}
