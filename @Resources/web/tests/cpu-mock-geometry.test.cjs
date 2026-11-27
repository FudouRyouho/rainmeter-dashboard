const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '../../..');
const browser = ['chromium', 'chromium-browser', 'google-chrome'].find(b => spawnSync('which', [b]).status === 0);

test('combined mock CPU paths stay within their viewBox, including buffer start and extremes', {skip: !browser}, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cpu-geometry-'));
  try {
    const base = pathToFileURL(path.join(root, 'COMBINADO') + path.sep).href;
    let html = fs.readFileSync(path.join(root, 'COMBINADO/index.html'), 'utf8');
    html = html.replace('<head>', `<head><base href="${base}">`);
    html = html.replace('</body>', `<script>
      setTimeout(() => {
        const paths = [...document.querySelectorAll('#cpu svg path[data-series]')]
          .filter(p => ['cpu-usage','cpu-clock','cpu-temp'].includes(p.dataset.series));
        const result = {paths: paths.map(p => ({series:p.dataset.series, d:p.getAttribute('d')})),
          extremes: GraphHelper.toPath([0, 1], 100, 56, 2, 2)};
        const el = document.createElement('pre'); el.id = 'geometry-result';
        el.textContent = JSON.stringify(result); document.body.appendChild(el);
      }, 2200);
    </script></body>`);
    const file = path.join(tmp, 'page.html'); fs.writeFileSync(file, html);
    const result = spawnSync(browser, ['--headless', '--no-sandbox', '--disable-gpu',
      '--allow-file-access-from-files', `--user-data-dir=${path.join(tmp, 'profile')}`,
      '--virtual-time-budget=3500', '--dump-dom', pathToFileURL(file).href], {encoding:'utf8', timeout:30000});
    assert.equal(result.status, 0, result.stderr);
    const match = /<pre id="geometry-result">([\s\S]*?)<\/pre>/.exec(result.stdout);
    assert.ok(match, 'browser did not produce geometry results');
    const out = JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    assert.equal(out.extremes, 'M0,54 L100,2');
    assert.equal(out.paths.length, 3);
    for (const p of out.paths) {
      const n = p.d.match(/-?\d+(?:\.\d+)?/g).map(Number);
      assert.ok(n.length >= 4, p.series);
      for (let i = 0; i < n.length; i += 2) {
        assert.ok(n[i] >= 0 && n[i] <= 100, `${p.series} x=${n[i]}`);
        assert.ok(n[i+1] >= 0 && n[i+1] <= 56, `${p.series} y=${n[i+1]}`);
      }
    }
  } finally { fs.rmSync(tmp, {recursive:true, force:true}); }
});
