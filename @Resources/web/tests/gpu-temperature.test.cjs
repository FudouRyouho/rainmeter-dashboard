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

test('GPU temperature renders on both sides and mock and clock remain functional', () => {
  const browser = [process.env.CHROME_BIN, process.env.BROWSER_BIN,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
  assert.ok(browser, 'Chromium browser unavailable; set CHROME_BIN');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gpu-dom-'));
  try {
    const markup = read('COMBINADO/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
    const fixture = markup.replace('</body>', `
<script>window.mocks_disabled=true; window.reading=62.4; window.RainmeterAPI={ReplaceVariables(ref){return ref.includes('GPU_TEMP_C') ? (reading === null ? ref : String(reading)) : ref.includes('GPU_CLOCK_MHZ') ? '1234' : '0';}};
window.callbacks={}; window.HeartbeatInstance={subscribe(id,fn){if(typeof id==='object') callbacks[id.id]=id.run; else callbacks[id]=fn;}}; window.intervals=[]; window.setInterval=fn=>intervals.push(fn);</script>
${script('graph-helper.js')}${script('alert-helper.js')}${script('alert-config.js')}${script('rainmeter-utils.js')}${script('bundle/gpu.bundle.js')}
<script>setTimeout(()=>{try {
const get = k => document.querySelector('[data-field="'+k+'"]').textContent;
const tick=()=>{callbacks['gpu-m']();callbacks['gpu-c']();callbacks['gpu-r'](); return [get('gpu-temp'),get('gpu-right-temp'),get('gpu-right-clock')];};
const first=tick(); reading=67.4; const second=tick(); reading=null; const missing=tick();
window.mocks_disabled=false;
(0,eval)(${JSON.stringify(read('@Resources/web/features/mock-data.js'))});
intervals.forEach(fn=>{try{fn();}catch(e){}});
const result={first,second,missing,mock:get('gpu-right-temp')};
document.body.innerHTML='<pre id="result">'+btoa(unescape(encodeURIComponent(JSON.stringify(result))))+'</pre>';
}catch(e){document.body.innerHTML='<pre id="error">'+String(e.stack)+'</pre>'; }},500);</script></body>`);
    const file = path.join(dir, 'fixture.html'); fs.writeFileSync(file, fixture, 'utf8');
    const run = spawnSync(browser, ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking', `--user-data-dir=${path.join(dir, 'profile')}`, '--virtual-time-budget=2000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
    assert.equal(run.status, 0, `browser error: ${run.error || run.stderr}`);
    const match = run.stdout.match(/<pre id="result">([^<]+)<\/pre>/);
    assert.ok(match, `fixture did not complete: ${run.stdout.slice(-3000)} ${run.stderr}`);
    const result = JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
    assert.deepEqual(result.first, ['62 °C', '62 °C', '1234 MHz']);
    assert.deepEqual(result.second, ['67 °C', '67 °C', '1234 MHz']);
    assert.deepEqual(result.missing, ['--°C', '--°C', '1234 MHz']);
    assert.match(result.mock, /^\d+ °C$/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
