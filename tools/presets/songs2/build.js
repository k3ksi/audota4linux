// Song presets v2 (2026-12-13). UI values -> normalized wire floats using the
// Studio 1.3.8 catalog ranges. Usage: node build.js OUTDIR  (writes slotN.bin)
'use strict';
const fs = require('fs');
const path = require('path');
const { buildBlob } = require('../../protocol.js');

const n = (v, lo, hi) => (v - lo) / (hi - lo);
const db = (v, lo, hi) => n(v, lo, hi);
const ms = v => n(v, 20, 2000);

// ---- effect builders (param order = catalog order) ----
const NS = (filter, thrDb, gate) => ({ id: 1400, paramNum: 4, params: [n(filter, 0, 10), db(thrDb, -100, 0), n(gate, 0, 10), db(0, -60, 3)] });
const DYNA = (sens, volDb = 0) => ({ id: 1200, paramNum: 2, params: [n(sens, 0, 10), db(volDb, -60, 6)] });
const CS = (att, sus, tone, volDb = 0) => ({ id: 1201, paramNum: 4, params: [n(att, 0, 10), n(sus, 0, 10), n(tone, 0, 10), db(volDb, -60, 6)] });
const TS808 = (drive, tone, level) => ({ id: 1103, paramNum: 3, params: [drive, tone, level].map(v => n(v, 0, 10)) });
const OCD = (drive, tone, vol) => ({ id: 1112, paramNum: 3, params: [drive, tone, vol].map(v => n(v, 0, 10)) });
const DISTPLUS = (dist, out) => ({ id: 1121, paramNum: 2, params: [n(dist, 0, 10), n(out, 0, 10)] });
const AMP = (model, gain, bass, mid, treble, pres, vol) =>
  ({ id: 1501, paramNum: 6, params: [model / 108, ...[gain, bass, mid, treble, pres, vol].map(v => n(v, 0, 10))] });
const CAB = (cab, lowCutHz = 19) =>
  ({ id: 1502, paramNum: 7, params: [cab / 75, db(0, -50, 6), n(lowCutHz, 19, 1000), 0, n(2.1, 0.5, 12), n(1.3, 0, 10), 0] });
const EQ5 = (g80, g240, g750, g2k2, g6k6, volDb = 0) =>
  ({ id: 1601, paramNum: 6, params: [...[g80, g240, g750, g2k2, g6k6].map(v => db(v, -12, 12)), db(volDb, -60, 3)] });
const RAT = (dist, filter, vol) => ({ id: 1119, paramNum: 3, params: [dist, filter, vol].map(v => n(v, 0, 10)) });
const EQ7 = (g60, g120, g400, g800, g1k6, g3k2, g6k4, volDb = 0) =>
  ({ id: 1602, paramNum: 8, params: [...[g60, g120, g400, g800, g1k6, g3k2, g6k4].map(v => db(v, -12, 12)), db(volDb, -60, 3)] });
const ACHORUS = (rateHz, depth, tone, delayMs) => ({ id: 1709, paramNum: 5, params: [n(rateHz, 0.1, 10), n(depth, 0, 10), n(tone, 0, 10), n(delayMs, 1, 50), db(0, -60, 3)] });
const CE1 = (rate, depth, tone) => ({ id: 1708, paramNum: 4, params: [n(rate, 0, 10), n(depth, 0, 10), n(tone, 0, 10), db(0, -60, 3)] });
const DDELAY = (t, fb, mix) => ({ id: 1800, paramNum: 6, params: [ms(t), n(fb, 0, 10), n(mix, 0, 10), db(0, -60, 3), 0, 0] });
const ADELAY = (t, fb, mix) => ({ id: 1801, paramNum: 6, params: [ms(t), n(fb, 0, 10), n(mix, 0, 10), db(0, -60, 3), 0, 0] });
const verb = id => (time, tone, mix) => ({ id, paramNum: 4, params: [n(time, 0, 10), n(tone, 0, 10), n(mix, 0, 10), db(0, -60, 3)] });
const ROOM = verb(1900), HALL = verb(1901), PLATE = verb(1902), SPRING = verb(1904);
// Amp+Cab (1500) with the cab-section tail used by factory Marshall presets ("Guns Roses", "20 Guns"):
// cab gain 0 dB, low/high cut off, distance/center 0.5, mic 0, back 0.6
const AC = (model, gain, bass, mid, treble, pres, vol, cab, lowCutHz = 19) =>
  ({ id: 1500, paramNum: 15, params: [model / 108, ...[gain, bass, mid, treble, pres, vol].map(v => n(v, 0, 10)), cab / 75,
    0.892857, n(lowCutHz, 19, 1000), 0, 0.5, 0.5, 0, 0.6] });

// amp idx: 33 65 Dlux Reverb Clean, 37 Twin R Clean, 55 JMC800 Drive, 70 Cali TripleRec Drive,
// 71 Cali TripleRec Higain, 97 ACE30 Clean, 98 ACE30 Drive
// cab idx: 8 65 Dlux Reverb 112, 12 Twin R 212, 16 1960 412, 17 Racto Traditional 412, 25 ACE30 212
const PRESETS = {
  2: { name: 'Everlong Clean', bpm: 158, fx: [
    NS(1.0, -80, 2.0), DYNA(4.0), AMP(37, 3.5, 5.0, 5.5, 6.5, 5.5, 7.5), CAB(12), ROOM(3.5, 6.5, 2.5)] },
  // v2: Fender Tone-Master-style driven Fender + RAT push into a Mesa 4x12 (Drop D, humbucker)
  3: { name: 'Everlong Dist', bpm: 158, fx: [
    NS(5.0, 0, 4.5), RAT(4.5, 6.0, 8.0), AMP(38, 5.5, 5.5, 6.5, 6.0, 5.0, 7.8), CAB(17, 80), ROOM(2.5, 6.0, 1.5)] },
  // v3: user wants it cleaner and more cutting, like the record. Back to v1 (approved "perfetto" before the
  // Tele retune made it muddy): light OCD into JMC800 Drive at low gain, less bass, more treble/presence,
  // EQ: -1.5 at 120, -2 at 400 (mud), +2 at 1.6k, +1.5 at 3.2k (bite), -1 at 6.4k; small room.
  4: { name: 'Beggin Maneskin', bpm: 134, fx: [
    NS(1.5, 0, 4.5), OCD(2.0, 6.5, 8.0), AC(55, 4.0, 4.0, 6.0, 7.0, 6.5, 8.0, 16, 90),
    EQ7(0, -1.5, -2, 0, 2, 1.5, -1), ROOM(1.5, 6.0, 1.0)] },
  // (v5.1 tried NS 1.5/5.5: pinch harmonics died -> reverted to the approved NS 5/3.5)
  // v5 = A/B/C variant B chosen by the user (Telecaster): 5150/6505 style like the factory "6505 Rhythm"
  // (5605 Higain on 5051III G12 412). Tuned for pinch harmonics (gentle NS, 1.6k +2 / 3.2k +1, brighter 808,
  // presence 6.5) then de-noised without choking them: NS Filter 5 / Gate 3.5, 808 drive 1.0 with level 9.2,
  // amp gain 9.0, 6.4k -3.5 (hiss band).
  5: { name: 'Bring Me To Life', bpm: 95, fx: [
    NS(5.0, 0, 3.5), TS808(1.0, 7.0, 9.2), AC(89, 9.0, 5.5, 3.5, 6.0, 6.5, 8.7, 54, 70),
    EQ7(0, 1.5, -1, 0, 2, 1, -3.5), ROOM(1.5, 5.5, 1.0)] },
  6: { name: 'The Kill Clean', bpm: 91, fx: [
    NS(1.0, -80, 2.0), CS(7.0, 3.5, 8.0), AMP(97, 3.0, 5.0, 5.5, 6.5, 6.0, 7.5), CAB(25),
    DDELAY(495, 3.0, 2.5), HALL(5.0, 6.5, 3.0)] },
  // v5 = A/B/C variant C chosen by the user (Telecaster). Lesson: factory high-gain presets keep the NS
  // Filter at ~1.3 (our 5 made it dull, no bite or sustain); the Gate (5.5) is what keeps it silent.
  // 808 as clean boost into VHX2 Higain (amp of the factory Eddie Higain) on 5051III G12 412.
  7: { name: 'The Kill Dist', bpm: 91, fx: [
    NS(1.5, 0, 5.5), TS808(0.5, 8.5, 8.9), AC(17, 8.8, 5.5, 5.5, 6.5, 6.5, 8.5, 54, 70),
    EQ7(0, 1.5, -1, 0, 2, 1.5, -2), DDELAY(495, 1.5, 1.0), HALL(4.0, 6.0, 1.5)] },
  // v11.2: NS back to the approved 5.5/4 (1.5/5.5 sounded less distorted), 808 drive 2 -> 3, level 9.2.
  // v11 = variant B, chosen by the user on a Telecaster: factory "Guns Roses" style, JMC900 Higain gain 9,
  // 808 drive 2 in front, no mid boosts (slight 400/800 cut vs nasal), 3.2k/6.4k cut vs fizz, strong NS.
  8: { name: 'Crazy Train', bpm: 138, fx: [
    NS(5.5, 0, 4.0), TS808(3.0, 6.0, 9.2), AC(57, 9.0, 5.0, 4.5, 6.0, 5.0, 8.5, 33, 60),
    EQ7(0, 0, -1.5, -0.5, 0, -1, -3), ACHORUS(0.5, 2.5, 7.0, 15.0), SPRING(1.5, 5.0, 1.5)] },
  9: { name: "L'amore non mi basta", bpm: 120, fx: [
    NS(1.0, -80, 2.0), CS(6.0, 4.0, 7.5), AMP(33, 3.5, 5.0, 5.0, 6.0, 5.5, 7.6), CAB(8),
    CE1(2.0, 4.0, 8.0), DDELAY(380, 2.5, 1.8), HALL(5.5, 6.5, 3.0)] },
};

const out = process.argv[2] || __dirname;
fs.mkdirSync(out, { recursive: true });

// Noise fixes on existing presets (sound kept, only noise sources touched).
// Factory high-gain presets use NS threshold 0 dB with Noise Filter 1.0-7.3; Filter is the
// reduction amount (factory Eddie Higain at 1.0 was audibly noisy).
const { parseBlob } = require('../../protocol.js');
function patch(src, slot, fn) {
  const p = parseBlob(fs.readFileSync(path.join(__dirname, src)));
  const effects = p.effects.map(e => ({ id: e.id, on: e.on, sub: e.sub, paramNum: e.paramNum, raw: [...e.raw] }));
  fn(effects);
  fs.writeFileSync(path.join(out, `slot${slot}.bin`), buildBlob({ name: p.name, bpm: p.bpm, effects }));
  console.log(`slot ${slot}: ${p.name} (patched, ${effects.length} fx)`);
}
const asRaw = e => ({ id: e.id, on: 1, sub: 0, paramNum: e.paramNum, raw: [...e.params, ...Array(15).fill(0)].slice(0, 15) });
// 1A Deluxe Clean (user-made in Studio): RC Drive gain 4 -> 0 (factory value), add a gentle NS first
patch('src-slot0-deluxe-app.bin', 0, fx => {
  const rc = fx.find(e => e.id === 1101); rc.raw[2] = 0;
  fx.unshift(asRaw(NS(3.0, 0, 3.0)));
});
// 1B Eddie Higain: stronger NS, amp gain 8.0 -> 7.2
patch('src-slot1-eddie.bin', 1, fx => {
  const ns = fx.find(e => e.id === 1400); ns.raw.splice(0, 3, n(5.5, 0, 10), 1, n(4.5, 0, 10));
  const amp = fx.find(e => e.id === 1501); amp.raw[1] = n(7.2, 0, 10);
});
for (const [slot, p] of Object.entries(PRESETS)) {
  const effects = p.fx.map(e => {
    if (e.mic) { e.params.splice(11, 2, ...e.mic); delete e.mic; }
    for (const v of e.params) if (!(v >= 0 && v <= 1)) throw new Error(`${p.name}: ${e.id} out of range ${v}`);
    return { id: e.id, on: 1, sub: 0, paramNum: e.paramNum, params: e.params };
  });
  fs.writeFileSync(path.join(out, `slot${slot}.bin`), buildBlob({ name: p.name.slice(0, 27), bpm: p.bpm, effects }));
  console.log(`slot ${slot}: ${p.name} (${effects.length} fx)`);
}
