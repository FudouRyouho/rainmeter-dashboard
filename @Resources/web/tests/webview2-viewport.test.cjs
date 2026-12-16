const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Web viewport matches the skin background', () => {
  const ini = fs.readFileSync(path.join(__dirname, '../../../COMBINADO/COMBINADO.ini'), 'utf8');
  const sections = new Map();
  let current;
  for (const line of ini.split(/\r?\n/)) {
    const section = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (section) {
      current = section[1].toLowerCase();
      if (!sections.has(current)) sections.set(current, new Map());
      continue;
    }
    const option = line.match(/^\s*([^;\s=]+)\s*=\s*(.*?)\s*$/);
    if (current && option) sections.get(current).set(option[1].toLowerCase(), option[2]);
  }
  const background = sections.get('background');
  const web = sections.get('web');
  assert.ok(background);
  assert.ok(web);
  assert.equal(background.get('w'), '680');
  assert.equal(background.get('h'), '720');
  assert.equal(web.get('x'), '0');
  assert.equal(web.get('y'), '0');
  assert.equal(web.get('w'), background.get('w'));
  assert.equal(web.get('h'), background.get('h'));
});
