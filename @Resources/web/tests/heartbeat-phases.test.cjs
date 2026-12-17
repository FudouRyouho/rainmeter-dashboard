const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const web = path.join(__dirname, '..');

function setup() {
  const calls = [], timers = [];
  let clock = 0;
  const utils = { whenReady: fn => fn({}), getMeasure: () => ({ getNumber: () => 1, getString: () => '' }), getMeasures: () => [], updateAll() {}, bytesToGB: n => n / 1e9, setField() {}, getRightRoot() {}, setState() {} };
  const window = { RainmeterUtils: utils, GraphHelper: { createRing: () => [], push() {} } };
  const context = vm.createContext({ window, document: { querySelector: () => null, querySelectorAll: () => [] }, performance: { now: () => clock }, setTimeout: fn => (timers.push(fn), timers.length), clearTimeout() {}, setInterval: fn => (timers.push(fn), timers.length), clearInterval() {}, AlertHelper: { fmtPct: String, fmtGHz: String, fmtDegC: String, fmtVolt: String, fmtRPM: String, fmtGB: String, fmtMBorGB: String } });
  const load = name => vm.runInContext(fs.readFileSync(path.join(web, name), 'utf8'), context);
  load('heartbeat.js');
  const hb = new window.Heartbeat.Heartbeat(1000, () => ({}));
  window.HeartbeatInstance = context.HeartbeatInstance = hb;
  const subscribe = hb.subscribe.bind(hb);
  hb.subscribe = function(a, b, c) {
    const id = typeof a === 'object' ? a.id : a;
    const wrap = fn => ctx => { calls.push(id); clock++; return fn(ctx); };
    if (typeof a === 'object') return subscribe({ ...a, run: wrap(a.run) });
    return subscribe(a, wrap(b), c);
  };
  load('bundle/cpu.bundle.js'); load('bundle/mem.bundle.js');
  hb.firstTickMode = 'time'; hb.firstTickExtraWaitMs = 0;
  hb.start(); timers.shift()();
  return { hb, calls, tick: () => timers[0]() };
}

test('real CPU and memory bundles execute phase order and attribute timings', () => {
  const { hb, calls } = setup();
  assert.deepEqual(calls, ['cpu-m', 'mem-m', 'cpu-c', 'mem-c', 'cpu-r', 'mem-r']);
  assert.deepEqual(JSON.parse(JSON.stringify(hb.metrics.lastTick.phases)), { measure: 2, compute: 2, render: 2 });
});

test('public subscription replacement, priority, dividers and legacy overload', () => {
  const { hb, calls, tick } = setup(); calls.length = 0;
  hb.subscribe({ id: 'replace', phase: 'measure', order: 2, run() {} });
  hb.subscribe({ id: 'replace', phase: 'measure', order: 1, run() {} });
  hb.subscribe({ id: 'later', phase: 'measure', order: 3, divider: 2, run() {} });
  hb.subscribe({ id: 'disabled', phase: 'measure', divider: -1, run() {} });
  hb.subscribe('compute', () => {}, { id: 'legacy', order: 1 });
  tick();
  assert.deepEqual(calls, ['replace', 'later', 'cpu-m', 'mem-m', 'compute', 'cpu-c', 'mem-c', 'cpu-r', 'mem-r']);
  hb.unsubscribe('replace'); calls.length = 0; tick();
  assert.deepEqual(calls, ['cpu-m', 'mem-m', 'compute', 'cpu-c', 'mem-c', 'cpu-r', 'mem-r']);
});
