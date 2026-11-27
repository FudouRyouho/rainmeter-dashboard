const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');

const WEB = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(WEB, f), 'utf8');

function loadHelper() {
  const ctx = {window: {}};
  ctx.window.window = ctx.window;
  vm.runInNewContext(read('alert-config.js'), ctx.window);
  vm.runInNewContext(read('alert-helper.js'), ctx);
  return {H: ctx.window.AlertHelper, index: ctx.window.ALERT_INDEX};
}

const BROWSER = ['chromium', 'chromium-browser', 'google-chrome'].find(
  b => spawnSync('which', [b]).status === 0);

test('real writer → observer → computed colour: normal→warn→crit→normal', {skip: !BROWSER}, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'alert-'));
  try {
    const scripts = ['alert-config.js', 'alert-helper.js', 'alert-text.js', 'rainmeter-utils.js']
      .map(f => `<script src="file://${path.join(WEB, f)}"></script>`).join('\n');
    const page = `<!doctype html><html><head>
<link rel="stylesheet" href="file://${path.join(WEB, 'style.css')}"></head>
<body><div class="tile"><span data-field="cpu-usage">x</span>
<span data-field="disk-usedPct">y</span></div><span id="probe" style="color:var(--fg)"></span>
${scripts}
<pre id="out"></pre>
<script>
const wait = () => new Promise(r => setTimeout(r, 30));
const el = document.querySelector('[data-field="cpu-usage"]');
const disk = document.querySelector('[data-field="disk-usedPct"]');
const snap = () => ({alert: el.getAttribute('data-alert'),
  classes: [...el.classList].filter(c => c.startsWith('text-')),
  color: getComputedStyle(el).color});
(async () => {
  const steps = [];
  for (const v of [10, 90, 99, 10]) {
    RainmeterUtils.setState('cpu-usage', v, 'cpu-usage', document);
    await wait(); steps.push(snap());
  }
  RainmeterUtils.setState('disk-usedPct', 99, 'disk-usedPct', document);
  await wait();
  document.getElementById('out').textContent = JSON.stringify({steps,
    disk: {alert: disk.getAttribute('data-alert'), classes: [...disk.classList].filter(c => c.startsWith('text-')),
      color: getComputedStyle(disk).color},
    normal: getComputedStyle(document.getElementById('probe')).color});
})();
</script></body></html>`;
    const file = path.join(tmp, 'page.html');
    fs.writeFileSync(file, page);
    const r = spawnSync(BROWSER, ['--headless', '--no-sandbox', '--disable-gpu',
      '--allow-file-access-from-files', `--user-data-dir=${path.join(tmp, 'profile')}`,
      '--virtual-time-budget=5000', '--dump-dom', `file://${file}`], {encoding: 'utf8', timeout: 60000});
    const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || '');
    assert.ok(m && m[1].trim(), `browser produced no result: ${r.stderr}`);
    const out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    const expected = [
      {alert: 'normal', classes: ['text-normal'], color: out.normal},
      {alert: 'warn', classes: ['text-alerta'], color: 'rgb(255, 183, 77)'},
      {alert: 'crit', classes: ['text-peligro'], color: 'rgb(255, 82, 82)'},
      {alert: 'normal', classes: ['text-normal'], color: out.normal},
    ];
    assert.deepEqual(out.steps, expected);
    // Política documentada: disk-usedPct sin umbral = normal (no es evaluación).
    assert.deepEqual(out.disk, {alert: 'normal', classes: ['text-normal'], color: out.normal});
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('disk-usedPct has an explicit, threshold-free normal policy', () => {
  const {H, index} = loadHelper();
  assert.deepEqual({...index['disk-usedPct']}, {direction: 'none'});
  for (const v of [0, 50, 79, 80, 99, 100]) {
    assert.equal(H.computeState(v, index['disk-usedPct']), 'normal');
    assert.equal(H.computeState(v, undefined), 'normal');
  }
});

test('configured disk alerts keep boundaries and used/free/activity stay distinct', () => {
  const {H, index} = loadHelper();
  const s = (k, v) => H.computeState(v, index[k]);
  // actividad (% tiempo de disco): high_is_bad 80/95
  assert.deepEqual([79.9, 80, 94.9, 95].map(v => s('disk-usagePct', v)), ['normal', 'warn', 'warn', 'crit']);
  // libre: low_is_bad 20/10
  assert.deepEqual([20.1, 20, 10.1, 10].map(v => s('disk-freePct', v)), ['normal', 'warn', 'warn', 'crit']);
  // 90 % usado == 10 % libre: libre es crítico, usado no se interpreta como libre ni como actividad
  assert.equal(s('disk-freePct', 100 - 90), 'crit');
  assert.equal(s('disk-usedPct', 90), 'normal');
  assert.equal(s('disk-usagePct', 90), 'warn');
  assert.equal(s('disk-readPct', 85), 'warn');
  // An explicitly supplied used-space policy is evaluated independently.
  const configuredUsed = {direction: 'high_is_bad', warn: 70, crit: 90};
  assert.deepEqual([69.9, 70, 89.9, 90].map(v => H.computeState(v, configuredUsed)),
    ['normal', 'warn', 'warn', 'crit']);
});

test('writer emits data-alert and a single vocabulary maps to text classes', () => {
  const {H} = loadHelper();
  const attrs = {};
  H.assignState({setAttribute: (k, v) => { attrs[k] = v; }}, 'warn');
  assert.deepEqual(attrs, {'data-alert': 'warn'});
});
