const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = process.env.RAINMETER_PROJECT_ROOT || resolve(__dirname, '../../..');
const config = readFileSync(resolve(root, 'COMBINADO/COMBINADO.ini'), 'utf8');
const source = readFileSync(resolve(root, '@Resources/web/bundle/cpu.bundle.js'), 'utf8');

test('CPU_TOTAL selects the native aggregate CPU measure', () => {
  const section = config.replace(/\r\n/g, '\n').match(/^\[CPU_TOTAL\]\n([^[]*)/m);
  assert.ok(section, 'CPU_TOTAL must be defined');
  assert.match(section[1], /^Measure=CPU$/m);
  assert.match(section[1], /^Processor=0$/m);
});

test('CPU usage text, graph and alert use the native total even with positive VSB values', () => {
  for (const total of [12, 0]) {
    const vsb = [66.2, 1.38, 41.3, 1410, 1750.2, 3, 36.2, 100, 2225, ...Array(7).fill(0)];
    const rings = [], fields = new Map(), states = new Map(), callbacks = new Map();
    const HeartbeatInstance = { subscribe(name, callback) { if (typeof name === 'object') callbacks.set(name.id, name.run); else callbacks.set(name, callback); } };
    const measure = value => ({ ok: true, getNumber: () => value, getString: () => '' });
    const window = {
      HeartbeatInstance,
      RainmeterUtils: {
        whenReady(callback) { callback({}); },
        getMeasure(_api, name) { return measure(name === 'CPU_TOTAL' ? total : 0); },
        getMeasures() { return vsb.map(measure); },
        setField(name, value) { fields.set(name, value); },
        setState(name, value) { states.set(name, value); },
        getRightRoot() { return null; },
      },
      GraphHelper: { createRing() { const ring = []; rings.push(ring); return ring; }, push(ring, value) { ring.push(value); } },
    };
    vm.runInNewContext(source, {
      window, HeartbeatInstance,
      document: { querySelector: () => null, querySelectorAll: () => [] },
      AlertHelper: { fmtPct: value => `${value}%` },
    });
    callbacks.get('cpu-c')();
    callbacks.get('cpu-r')();
    assert.equal(fields.get('cpu-usage'), `${total}%`);
    assert.deepEqual(rings[0], [total]);
    assert.equal(states.get('cpu-usage'), total);
    assert.deepEqual(rings.slice(3).map(ring => ring[0]), vsb);
  }
});
