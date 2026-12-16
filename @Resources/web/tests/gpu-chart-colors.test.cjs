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

test('GPU right chart colors and geometry in native bundle and mock', () => {
  const browser = [process.env.CHROME_BIN, process.env.BROWSER_BIN,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
  assert.ok(browser, 'Chromium browser unavailable; set CHROME_BIN');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gpu-colors-'));
  try {
    const markup = read('COMBINADO/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
    const fixture = markup.replace('</body>', `
<style>${read('@Resources/web/style.css')}</style>
<script>window.mocks_disabled=true; window.reading=1000; window.RainmeterAPI={ReplaceVariables(ref){return ref.includes('GPU_FAN_RPM') ? String(reading) : ref.includes('GPU_VRAM_CLOCK_MHZ') ? String(reading*2) : ref.includes('GPU_TEMP_C') ? '62' : '0';}};
window.callbacks={}; window.HeartbeatInstance={subscribe(id,fn){if(typeof id==='object') callbacks[id.id]=id.run; else callbacks[id]=fn;}}; window.intervals=[]; window.setInterval=fn=>intervals.push(fn);</script>
${script('graph-helper.js')}${script('alert-helper.js')}${script('alert-config.js')}${script('rainmeter-utils.js')}${script('bundle/gpu.bundle.js')}
<script>setTimeout(()=>{try {
document.querySelector('#gpu-right').closest('.right-panel').style.display='block';
const paths=['fanRPM','vramClockMHz','temp'].map(k=>document.querySelector('path[data-gpu-right="'+k+'"]'));
const tokens=['--gpu-fan','--gpu-vramclock','--gpu-temp'];
const snapshot=()=>paths.map((p,i)=>{const probe=document.createElementNS('http://www.w3.org/2000/svg','path'); probe.style.stroke='var('+tokens[i]+')'; p.parentNode.appendChild(probe); const r=p.getBoundingClientRect(); const result={stroke:getComputedStyle(p).stroke, expected:getComputedStyle(probe).stroke, d:p.getAttribute('d'), width:r.width,height:r.height, scoped:!!p.closest('.tile-gpu')}; probe.remove(); return result;});
const tick=()=>{callbacks['gpu-m']();callbacks['gpu-c']();callbacks['gpu-r']();};
tick(); reading=1500; tick(); const nativeFirst=snapshot(); reading=2000; tick(); const nativeSecond=snapshot();
window.mocks_disabled=false; (0,eval)(${JSON.stringify(read('@Resources/web/features/mock-data.js'))});
intervals.forEach(fn=>fn()); intervals.forEach(fn=>fn()); const mockFirst=snapshot(); intervals.forEach(fn=>fn()); const mockSecond=snapshot();
const result={nativeFirst,nativeSecond,mockFirst,mockSecond}; document.body.innerHTML='<pre id="result">'+btoa(unescape(encodeURIComponent(JSON.stringify(result))))+'</pre>';
}catch(e){document.body.innerHTML='<pre id="error">'+String(e.stack)+'</pre>'; }},500);</script></body>`);
    const file = path.join(dir, 'fixture.html'); fs.writeFileSync(file, fixture, 'utf8');
    const run = spawnSync(browser, ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking', `--user-data-dir=${path.join(dir, 'profile')}`, '--virtual-time-budget=2000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
    assert.equal(run.status, 0, `browser error: ${run.error || run.stderr}`);
    const match = run.stdout.match(/<pre id="result">([^<]+)<\/pre>/);
    assert.ok(match, `fixture did not complete: ${run.stdout.slice(-3000)} ${run.stderr}`);
    const result = JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
    for (const route of ['native', 'mock']) {
      const first = result[route + 'First'], second = result[route + 'Second'];
      for (let i = 0; i < 3; i++) {
        for (const item of [first[i], second[i]]) {
          assert.notEqual(item.stroke, 'none', `${route} series ${i}`);
          assert.notEqual(item.stroke, 'rgba(0, 0, 0, 0)', `${route} series ${i}`);
          assert.equal(item.stroke, item.expected, `${route} series ${i}`);
          assert.ok(item.width > 0 && item.height > 0, `${route} series ${i} bounds`);
          assert.equal(item.scoped, false);
        }
        if (i < 2) assert.notEqual(first[i].d, second[i].d, `${route} series ${i} geometry`);
      }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
