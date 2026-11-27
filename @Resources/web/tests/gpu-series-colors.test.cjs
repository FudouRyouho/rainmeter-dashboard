const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '../../..');
const browser = ['chromium', 'chromium-browser', 'google-chrome'].find(b => spawnSync('which', [b]).status === 0);

for (const native of [false, true]) {
  test(`GPU right series use palette colors and update geometry (${native ? 'native' : 'mock'})`, {skip: !browser}, () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gpu-colors-'));
    try {
      let page = fs.readFileSync(path.join(root, 'COMBINADO/index.html'), 'utf8');
      const base = pathToFileURL(path.join(root, 'COMBINADO') + path.sep).href;
      const host = native ? `<script>window.chrome=window.chrome||{}; window.chrome.webview={};
        window.RainmeterAPI={GetMeasure:n=>({GetValue:()=>({GPU_FAN_RPM:1800,GPU_VRAM_CLOCK_MHZ:5000,GPU_TEMP_C:62}[n] || 42),GetString:()=>"42"}),Execute:()=>{}};</script>` : '';
      page = page.replace('<head>', `<head><base href="${base}">${host}`);
      page = page.replace('</body>', `<script>
        const panel = document.querySelector('.right-panel[data-panel="gpu"]');
        panel.style.display = 'block';
        const paths = ['gpu-fan-rpm', 'gpu-vram-clock', 'gpu-temp'].map(s => panel.querySelector('path[data-series="'+s+'"]'));
        const token = n => { const e = document.createElement('span'); e.style.color = 'var('+n+')'; panel.appendChild(e); return getComputedStyle(e).color; };
        let initial;
        setTimeout(() => { initial = paths.map(p => p.getAttribute('d')); }, 1200);
        setTimeout(() => {
          const out = document.createElement('pre'); out.id = 'gpu-colors-result';
          out.textContent = JSON.stringify({initial, paths: paths.map(p => ({d:p.getAttribute('d'),stroke:getComputedStyle(p).stroke})),
            tokens: [token('--gpu-fan'), token('--gpu-vramclock'), token('--gpu-temp')]}); document.body.appendChild(out);
        }, 4200);
      </script></body>`);
      const file = path.join(tmp, 'page.html'); fs.writeFileSync(file, page);
      const r = spawnSync(browser, ['--headless','--no-sandbox','--disable-gpu','--allow-file-access-from-files',
        `--user-data-dir=${path.join(tmp, 'profile')}`, '--virtual-time-budget=5500','--dump-dom',pathToFileURL(file).href],
        {encoding:'utf8', timeout:30000});
      assert.equal(r.status, 0, r.stderr);
      const m = /<pre id="gpu-colors-result">([\s\S]*?)<\/pre>/.exec(r.stdout);
      assert.ok(m, 'browser did not produce GPU result');
      const out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
      for (let i = 0; i < 3; i++) {
        assert.notEqual(out.paths[i].stroke, 'none');
        assert.notEqual(out.paths[i].stroke, 'rgba(0, 0, 0, 0)');
        assert.equal(out.paths[i].stroke, out.tokens[i]);
        assert.ok(out.paths[i].d);
        assert.notEqual(out.paths[i].d, out.initial[i], 'geometry should update after more samples');
      }
    } finally { fs.rmSync(tmp, {recursive:true, force:true}); }
  });
}
