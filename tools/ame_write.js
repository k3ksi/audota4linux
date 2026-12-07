#!/usr/bin/env node
// Write a preset into an AME-200 Pro slot using live USB commands (proven path;
// the bulk import command 59 does not work reliably over raw hidraw).
// Input: a .ame200pro blob (852 B, Studio export) or a JSON file:
//   { "name": "...", "bpm": 120,
//     "effects": [ { "id": 1103, "on": 1, "sub": 1, "params": [1.5, 9, 8.5, 9] } ] }
// "params" are UI values (0..10); they are divided by 10 on the wire.
// Usage: node ame_write.js PRESET_FILE SLOT
'use strict';
const fs = require('fs');
const { AmeDevice, parseBlob, buildBlob, writePreset } = require('./protocol.js');

const file = process.argv[2];
const slot = parseInt(process.argv[3], 10);
if (!file || isNaN(slot)) {
  console.error('usage: node ame_write.js PRESET_FILE SLOT');
  process.exit(1);
}

const raw = fs.readFileSync(file);
let preset;
if (raw.length === 852) {
  preset = parseBlob(raw); // parseBlob returns params already normalized (wire form)
} else {
  const j = JSON.parse(raw.toString());
  preset = {
    name: j.name,
    bpm: j.bpm,
    effects: j.effects.map(e => ({
      id: e.id,
      on: e.on === undefined ? 1 : e.on,
      sub: e.sub || 0,
      paramNum: e.paramNum, // optional: count of UI-visible params (wire field)
      params: e.params.map(v => v / 10) // UI value -> normalized (trailing values
                                        // like output levels are kept as-is)
    }))
  };
  if (preset.name.length > 28) preset.name = preset.name.slice(0, 28);
}

const dev = AmeDevice.open();
try {
  const r = writePreset(dev, slot, preset);
  process.exitCode = r.ok ? 0 : 2;
} finally {
  dev.close();
}
