const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const noop = () => new Proxy(function () {}, {get: (_, k) => k === 'then' ? undefined : noop(), apply: () => noop()});
const stub = extra => new Proxy(extra, {get: (t, k) => k in t ? t[k] : (() => null)});

function newWindow() {
  const window = {};
  vm.runInNewContext(read('heartbeat.js'), {window, document: {}, Date, Math, setTimeout, clearTimeout, setInterval, clearInterval});
  const hb = new window.Heartbeat.Heartbeat(1000, () => ({}));
  return {hb};
}

function loadBundles(hb, files, calls) {
  const orig = hb.subscribe.bind(hb);
  hb.subscribe = function () { calls.push(Array.from(arguments)); return orig.apply(null, arguments); };
  for (const f of files) {
    const U = stub({whenReady: fn => fn({}), getMeasure: () => null});
    const win = {RainmeterUtils: U, GraphHelper: stub({createRing: () => []}), HeartbeatInstance: hb};
    const ctx = {window: win, HeartbeatInstance: hb, AlertHelper: stub({}), document: {querySelectorAll: () => [], querySelector: () => null}, console};
    vm.runInNewContext(read(f), ctx);
  }
}

const BUNDLES = ['cpu', 'mem', 'gpu', 'net', 'top', 'disk'].map(n => `bundle/${n}.bundle.js`);

test('bundle callbacks register in declared phases with stable distinct ids', () => {
  const {hb} = newWindow();
  loadBundles(hb, BUNDLES, []);
  const byId = Object.fromEntries(hb.subs.map(s => [s.id, s.phase]));
  assert.equal(hb.subs.length, new Set(hb.subs.map(s => s.id)).size);
  for (const b of ['cpu', 'mem', 'gpu', 'net', 'top', 'disk0']) {
    assert.equal(byId[`${b}-m`], 'measure', b);
    assert.equal(byId[`${b}-c`], 'compute', b);
    assert.equal(byId[`${b}-r`], 'render', b);
  }
  assert.ok(hb.subs.length >= 18);
});

test('two bundles run all measures, then computes, then renders, in registration order', () => {
  const {hb} = newWindow();
  const log = [];
  loadBundles(hb, ['bundle/cpu.bundle.js', 'bundle/mem.bundle.js'], []);
  for (const s of hb.subs) s.run = () => log.push(s.id);
  hb.tickCount = 0; hb._tick();
  assert.deepEqual(log, ['cpu-m', 'mem-m', 'cpu-c', 'mem-c', 'cpu-r', 'mem-r']);
});

test('heartbeat API: string overload, replace/unsubscribe by id, order, divider, -1', () => {
  const {hb} = newWindow();
  const log = [];
  hb.subscribe('measure', () => log.push('a'), {id: 'a'});
  hb.subscribe('render', () => log.push('r-late'), {id: 'rl', order: 200});
  hb.subscribe('render', () => log.push('r-early'), {id: 're', order: 1});
  hb.subscribe({id: 'x', phase: 'compute', run: () => log.push('x1')});
  hb.subscribe({id: 'x', phase: 'compute', run: () => log.push('x2')});
  hb.subscribe({id: 'off', phase: 'measure', divider: -1, run: () => log.push('off')});
  hb.subscribe({id: 'div', phase: 'compute', divider: 2, run: () => log.push('div')});
  hb.subscribe({id: 'gone', phase: 'measure', run: () => log.push('gone')});
  hb.unsubscribe('gone');
  hb.tickCount = 0; hb._tick(); // tickCount 1
  assert.deepEqual(log, ['a', 'x2', 'r-early', 'r-late']);
  log.length = 0; hb._tick(); // tickCount 2
  assert.deepEqual(log, ['a', 'x2', 'div', 'r-early', 'r-late']);
});

test('instrumentation attributes time to each phase', () => {
  const {hb} = newWindow();
  const t = {n: 0};
  const origNow = Date.now;
  hb.subscribe({id: 'm', phase: 'measure', run: () => {}});
  hb._tick();
  assert.ok('measure' in hb.metrics.lastTick.phases && 'compute' in hb.metrics.lastTick.phases);
  // phase work lands in its own bucket: spin in measure only
  hb.subscribe({id: 'm2', phase: 'measure', run: () => { const e = Date.now() + 30; while (Date.now() < e); }});
  hb._tick();
  assert.ok(hb.metrics.lastTick.phases.measure >= 25);
  assert.ok(hb.metrics.lastTick.phases.render < 25);
});
