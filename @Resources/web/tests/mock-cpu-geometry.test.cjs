const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '../../..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const script = p => `<script>${read('@Resources/web/' + p).replace(/<\/script/gi, '<\\/script')}</script>`;
let result;
function fixture() {
  if (result) return result;
  const browser = [process.env.CHROME_BIN, process.env.BROWSER_BIN, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
  assert.ok(browser, 'Chromium browser unavailable; set CHROME_BIN');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpu-geometry-'));
  try {
    const markup = read('COMBINADO/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
    const html = markup.replace('</body>', `
<script>window.mocks_disabled=true; window.reading=0; window.RainmeterAPI={ReplaceVariables(ref){if(ref.includes('CPU_TOTAL'))return String(reading); if(ref.includes('CPU_CLOCK_MHZ'))return String(1000+reading*30); if(ref.includes('CPU_TEMP_C'))return String(30+reading/2); return '0';}};
window.callbacks={}; window.HeartbeatInstance={subscribe(o){callbacks[o.id]=o.run;}}; window.intervals=[]; window.setInterval=fn=>intervals.push(fn);</script>
${script('graph-helper.js')}${script('alert-helper.js')}${script('alert-config.js')}${script('rainmeter-utils.js')}${script('bundle/cpu.bundle.js')}
<script>setTimeout(()=>{try {
const paths=['cpu-usage','cpu-clock','cpu-temp'].map(k=>document.querySelector('#cpu path[data-series="'+k+'"]'));
const snapshot=()=>paths.map(p=>p.getAttribute('d'));
const tick=()=>{callbacks['cpu-m']();callbacks['cpu-c']();callbacks['cpu-r']();};
reading=20; tick(); const nativeFirst=snapshot(); reading=80; tick(); const nativeSecond=snapshot();
const examples=[GraphHelper.toPath([0,1],176,60,2,2),GraphHelper.toPath([0,1],100,56,2,2)];
window.mocks_disabled=false; Math.random=()=>0.5; (0,eval)(${JSON.stringify(read('@Resources/web/features/mock-data.js'))});
intervals.forEach(fn=>fn()); const mockFirst=snapshot();
Math.random=()=>0; for(let i=0;i<30;i++) intervals.forEach(fn=>fn()); const mockLow=snapshot();
Math.random=()=>0.99; for(let i=0;i<100;i++) intervals.forEach(fn=>fn()); const mockHigh=snapshot();
const sizes=paths.map(p=>GraphHelper.getSizeForPath(p));
// Inject normalized endpoints only at the public drawing boundary; retain actual dimensions and margins.
const originalSize=GraphHelper.getSizeForPath, originalToPath=GraphHelper.toPath;
const sized=[], pending=[];
GraphHelper.getSizeForPath=function(p){const size=originalSize(p); if(paths.includes(p)){sized.push(p.getAttribute('data-series')); pending.push(p);} return size;};
GraphHelper.toPath=function(values,...args){const p=pending.shift(); return originalToPath(p && paths.includes(p) ? [0,1] : values,...args);};
intervals[0](); const endpoints=snapshot();
GraphHelper.getSizeForPath=originalSize; GraphHelper.toPath=originalToPath;
const data={nativeFirst,nativeSecond,examples,mockFirst,mockLow,mockHigh,sizes,sized,endpoints};
document.body.innerHTML='<pre id="result">'+btoa(unescape(encodeURIComponent(JSON.stringify(data))))+'</pre>';
}catch(e){document.body.innerHTML='<pre id="error">'+String(e.stack)+'</pre>'; }},500);</script></body>`);
    const file = path.join(dir, 'fixture.html'); fs.writeFileSync(file, html, 'utf8');
    const run = spawnSync(browser, ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking', `--user-data-dir=${path.join(dir, 'profile')}`, '--virtual-time-budget=2000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
    assert.equal(run.status, 0, `browser error: ${run.error || run.stderr}`);
    const match = run.stdout.match(/<pre id="result">([^<]+)<\/pre>/);
    assert.ok(match, `fixture failed: ${run.stdout.slice(-3000)} ${run.stderr}`);
    result = JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
    return result;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('controlled native CPU preserves scales, geometry and updates', () => {
  const r = fixture();
  const expected = (values, max) => Array.from({length:60}, (_, i) => {
    const v = i < 60-values.length ? 0 : values[i-(60-values.length)];
    return `${i ? ' L' : 'M'}${Math.round(i*100/59)},${Math.round(54-Math.min(1,v/max)*52)}`;
  }).join('');
  for (let i=0;i<3;i++) {
    const first = [20,1.6,40][i], second = [80,3.4,70][i], max = [100,5,100][i];
    assert.equal(r.nativeFirst[i], expected([first], max));
    assert.equal(r.nativeSecond[i], expected([first,second], max));
  }
});

test('mock CPU paths fit the actual SVG at startup and extremes', () => {
  const r = fixture();
  assert.deepEqual(r.examples, ['M0,58 L176,2', 'M0,54 L100,2']);
  assert.deepEqual(r.sizes, Array(3).fill({width:100,height:56}));
  assert.deepEqual(r.sized, ['cpu-usage','cpu-clock','cpu-temp']);
  assert.deepEqual(r.endpoints, Array(3).fill('M0,54 L100,2'));
  for (const key of ['mockFirst','mockLow','mockHigh']) for (const d of r[key]) {
    const points = [...d.matchAll(/[ML](\d+),(\d+)/g)].map(m=>[+m[1],+m[2]]);
    assert.equal(points.length, 50);
    for (const [x,y] of points) assert.ok(x>=0 && x<=100 && y>=0 && y<=56, `${key}: ${x},${y}`);
    assert.equal(points.at(-1)[0], 100);
  }
});
