// Kontrola výpočtov bez prehliadača: node test.mjs
import assert from 'node:assert/strict';
import { genVoltage, genPhase, pinVoltage, voltage } from './signal.js';
import { wrapSketch } from './compiler.js';

const g = { shape: 'sine', f: 100, vpp: 1, off: 1.65, t0: 0, ph0: 0 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
near(genVoltage(g, 2500), 2.15);
near(genVoltage({ ...g, shape: 'square' }, 6000), 1.15);
[0, 2500, 5000, 7500].forEach((t, i) => near(genVoltage({ ...g, shape: 'triangle' }, t), [1.65, 2.15, 1.65, 1.15][i]));
near(genPhase({ ...g, ph0: 0.25, t0: 10000 }, 10000), 0.25);       // zmena frekvencie nepreruší fázu
near(pinVoltage(128 / 255, 0), 3.3 * 128 / 255);
assert.deepEqual([100, 900].map(t => pinVoltage(10.5, t)), [3.3, 0]);   // PWM 50 %
assert.equal(voltage(null, 0, g, () => null), null);

const out = wrapSketch('int a;\nvoid setup() {\n}\nvoid loop() {\n  f(1);\n}\nvoid f(int x) {\n}\n');
assert.match(out, /void f\(int x\);/);                             // prototyp pred prvou funkciou
assert.match(out, /#line 2 "skec\.ino"\nvoid setup/);              // čísla riadkov sedia so skečom
console.log('OK');
