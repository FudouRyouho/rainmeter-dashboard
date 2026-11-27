const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('native GPU temperature updates both summaries and retains right clock', () => {
  let temperature = 62.4;
  const fields = {};
  const callbacks = {};
  const rightRoot = {};
  const U = {
    whenReady: fn => fn({}),
    getMeasure: (_, name) => name === 'GPU_TEMP_C' ? {getNumber: () => temperature} :
      name === 'GPU_CLOCK_MHZ' ? {getNumber: () => 1200} : null,
    updateAll: () => {}, getRightRoot: () => rightRoot,
    setField: (name, value) => { fields[name] = value; }, setState: () => {}
  };
  const GH = {createRing: () => [], push: () => {}};
  const AlertHelper = {
    fmtPct: n => `${n}%`, fmtMHz: n => `${n} MHz`, fmtDegC: n => `${Math.round(n)} °C`,
    fmtGB: n => `${n} GB`, fmtVolt: n => `${n} V`, fmtRPM: n => `${n} RPM`
  };
  const HeartbeatInstance = {subscribe: ({id, run}) => { callbacks[id] = run; }};
  const context = {window: {RainmeterUtils: U, GraphHelper: GH, HeartbeatInstance},
    HeartbeatInstance, AlertHelper, document: {querySelectorAll: () => []}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../bundle/gpu.bundle.js'), 'utf8'), context);
  function tick() { callbacks['gpu-m'](); callbacks['gpu-c'](); callbacks['gpu-r'](); }
  tick();
  assert.equal(fields['gpu-temp'], '62 °C');
  assert.equal(fields['gpu-right-temp'], '62 °C');
  assert.equal(fields['gpu-right-clock'], '1200 MHz');
  temperature = 67.4;
  tick();
  assert.equal(fields['gpu-temp'], '67 °C');
  assert.equal(fields['gpu-right-temp'], '67 °C');
  temperature = null;
  tick();
  assert.equal(fields['gpu-temp'], '--°C');
  assert.equal(fields['gpu-right-temp'], '--°C');
});
