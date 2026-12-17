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

let cached;
function fixtureResult() {
  if (cached) return cached;
  const browser = [process.env.CHROME_BIN, process.env.BROWSER_BIN, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));
  assert.ok(browser, 'Chromium browser unavailable');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'alert-contract-'));
  try {
    const markup = read('COMBINADO/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
    const fixture = markup.replace('</body>', `<style>${read('@Resources/web/style.css')}</style><script>window.mocks_disabled=true;</script>${script('alert-helper.js')}${script('alert-config.js')}${script('rainmeter-utils.js')}${script('alert-text.js')}
<script>setTimeout(async()=>{try {
const el=document.querySelector('[data-field="disk-usedPct"]');
const cpu=document.querySelector('[data-field="cpu-usage"]');
const activity=document.querySelector('[data-field="disk-usagePct"]');
const free=document.createElement('span');free.setAttribute('data-field','fixture-freePct');document.body.appendChild(free);
const classes=['text-normal','text-alerta','text-peligro'];
const colors=classes.map(c=>{const p=document.createElement('span');p.className=c;document.body.appendChild(p);const color=getComputedStyle(p).color;p.remove();return color});
const snap=e=>({state:e.getAttribute('data-alert'),classes:classes.filter(c=>e.classList.contains(c)),color:getComputedStyle(e).color});
const write=async(e,key,value,cfg)=>{RainmeterUtils.setState(key,value,cfg);await new Promise(r=>setTimeout(r,0));return snap(e)};
const transition=[]; for(const v of [0,85,95,0]) transition.push(await write(cpu,'cpu-usage',v,'cpu-usage'));
const boundaries=[];for(const v of [89.99,90,94.99,95]) boundaries.push(await write(el,'disk-usedPct',v,'disk-usedPct'));
ALERT_INDEX['disk-usedPct']={direction:'high_is_bad',warn:70,crit:80};
const override=[];for(const v of [69.99,70,79.99,80]) override.push(await write(el,'disk-usedPct',v,'disk-usedPct'));
const other=[await write(activity,'disk-usagePct',80,'disk-usagePct'),await write(free,'fixture-freePct',10,'disk-freePct'),await write(cpu,'cpu-usage',85,'cpu-usage')];
el.setAttribute('data-state','peligro');await new Promise(r=>setTimeout(r,0));const legacy=snap(el);
const latest=await write(el,'disk-usedPct',0,'disk-usedPct');
document.body.innerHTML='<pre id="result">'+btoa(unescape(encodeURIComponent(JSON.stringify({colors,transition,boundaries,override,other,legacy,latest}))))+'</pre>';
}catch(e){document.body.innerHTML='<pre id="error">'+String(e.stack)+'</pre>'}},500);</script></body>`);
    const file = path.join(dir, 'fixture.html'); fs.writeFileSync(file, fixture, 'utf8');
    const run = spawnSync(browser, ['--headless','--disable-gpu','--no-first-run','--disable-background-networking',`--user-data-dir=${path.join(dir,'profile')}`,'--virtual-time-budget=3000','--dump-dom',pathToFileURL(file).href], {encoding:'utf8',timeout:20000,maxBuffer:4*1024*1024});
    assert.equal(run.status, 0, `${run.error || ''} ${run.stderr}`);
    const match = run.stdout.match(/<pre id="result">([^<]+)<\/pre>/); assert.ok(match, run.stdout.slice(-3000));
    cached=JSON.parse(Buffer.from(match[1],'base64').toString('utf8'));
    return cached;
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
}
function check(r, items, states) { items.forEach((item,i)=>{const n=['normal','warn','crit'].indexOf(states[i]); assert.equal(item.state,states[i]);assert.deepEqual(item.classes,[['text-normal','text-alerta','text-peligro'][n]]);assert.equal(item.color,r.colors[n]);}); }
test('canonical transitions and legacy updates',()=>{const r=fixtureResult();check(r,r.transition,['normal','warn','crit','normal']);assert.deepEqual(r.legacy.classes,['text-peligro']);assert.equal(r.legacy.color,r.colors[2]);check(r,[r.latest],['normal']);});
test('missing used-space configuration uses inclusive defaults',()=>{const r=fixtureResult();assert.deepEqual(r.boundaries.map(x=>x.state),['normal','warn','warn','crit']);check(r,r.boundaries,['normal','warn','warn','crit']);});
test('explicit used override and distinct configured metrics',()=>{const r=fixtureResult();check(r,r.override,['normal','warn','warn','crit']);check(r,r.other,['warn','crit','warn']);});
