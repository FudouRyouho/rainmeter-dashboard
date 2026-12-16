const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const root = resolve(__dirname, '../../..');
const source = readFileSync(resolve(root, '@Resources/web/rainmeter-utils.js'), 'utf8');
function load(api) {
  const timers = [], warnings = [], window = { RainmeterAPI: api };
  vm.runInNewContext(source, { window, document: {}, setTimeout: fn => timers.push(fn), console: { warn: (...args) => warnings.push(args), info() {}, log() {} } });
  let calls = 0;
  window.Rainmeter.whenReady(() => calls++);
  while (timers.length) timers.shift()();
  assert.equal(calls, 1);
  return { rm: window.Rainmeter, utils: window.RainmeterUtils, warnings };
}
const comError = new Error('COM read failed');
function host(values) {
  return new Proxy({ ReplaceVariables(ref) {
    if (ref.includes('Throw')) throw comError;
    return Object.hasOwn(values, ref) ? values[ref] : ref;
  } }, { get(target, key) { if (key in target) return target[key]; throw new Error('unknown COM property'); } });
}
test('synchronous host reads live numeric and natural string values', () => {
  const values = { '[CPU:32]': '0.00000123000000000000000000000000', '[CPU]': '', '[Bytes:32]': '4294967297.00000000000000000000000000000000' };
  const { rm } = load(host(values));
  const m = rm.getMeasure('CPU');
  assert.equal(m.getValue(), 0.00000123); assert.equal(m.getString(), '');
  assert.equal(rm.getMeasure('CPU'), m);
  values['[CPU:32]'] = '12.34567890123456700000000000000000'; values['[CPU]'] = 'live';
  assert.equal(m.getValue(), 12.345678901234567); assert.equal(m.getString(), 'live');
  values['[CPU:32]'] = '-1.25'; assert.equal(m.getValue(), -1.25);
  values['[CPU:32]'] = '0'; assert.equal(m.getValue(), 0);
  assert.equal(rm.getMeasure('Bytes').getValue(), 4294967297);
});
test('unresolved, invalid and throwing reads are unavailable and deduplicated', () => {
  const { rm, utils, warnings } = load(host({ '[Empty:32]': '', '[Bad:32]': 'not numeric' }));
  for (const name of ['Missing', 'Empty', 'Bad', 'Throw']) {
    const measure = rm.getMeasure(name);
    for (let i = 0; i < 2; i++) { assert.equal(measure.getValue(), 0); assert.equal(measure.unavailable, true); }
  }
  assert.equal(utils.getDiagnostics().length, 4);
  assert.equal(warnings.length, 4);
  assert.equal(utils.getDiagnostics().find(d => d.name === 'Throw').error, comError);
});
test('unresolved and throwing string reads retain cause and warn once', () => {
  const { rm, utils, warnings } = load(host({}));
  for (const name of ['Missing', 'Throw']) {
    const measure = rm.getMeasure(name);
    for (let i = 0; i < 2; i++) {
      assert.equal(measure.getString(), '');
      assert.equal(measure.unavailable, true);
    }
  }
  assert.equal(warnings.length, 2);
  assert.equal(utils.getDiagnostics().find(d => d.name === 'Throw').error, comError);
  assert.equal(utils.getDiagnostics().find(d => d.name === 'Missing').stage, 'getString');
});
test('unsupported COM contract waits and reports fallback rather than ready host', () => {
  const timers = [], warnings = [], window = { RainmeterAPI: new Proxy({}, { get() { throw new Error('unknown'); } }) };
  vm.runInNewContext(source, { window, document: {}, setTimeout: fn => timers.push(fn), console: { warn: (...args) => warnings.push(args), info() {}, log() {} } });
  let calls = 0, received;
  window.Rainmeter.whenReady(api => { calls++; received = api; });
  let count = 0;
  while (timers.length) { count++; assert.ok(count <= 11); timers.shift()(); }
  assert.equal(count, 11); assert.equal(calls, 1); assert.equal(received.__isFallback, true);
  assert.equal(warnings.length, 1);
});
test('INI selects upstream plugin without legacy host setting', () => {
  const ini = readFileSync(resolve(root, 'COMBINADO/COMBINADO.ini'), 'utf8');
  assert.match(ini, /^Plugin=WebView2\s*$/mi);
  assert.doesNotMatch(ini, /^HostObject\s*=/mi);
});
