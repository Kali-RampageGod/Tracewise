const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const text = fs.readFileSync(path.join(__dirname, '..', 'manifest.yml'), 'utf8');

function block(startRe) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => startRe.test(l));
  assert.ok(i >= 0, 'block not found: ' + startRe);
  const indent = lines[i].match(/^ */)[0].length;
  const out = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j];
    if (l.trim() && l.match(/^ */)[0].length <= indent) break;
    out.push(l);
  }
  return out.join('\n');
}

const mcp = block(/^ {2}rovo:mcp:/);
const tools = [...mcp.matchAll(/^\s+- (tracewise-[a-z-]+)\s*$/gm)].map((m) => m[1]);

test('MCP module exposes exactly the four advisor tools', () => {
  assert.deepStrictEqual(tools.sort(), [
    'tracewise-check-work-item',
    'tracewise-explain-deduction',
    'tracewise-open-findings',
    'tracewise-release-confidence',
  ]);
});

test('every MCP tool is a defined action with a GET verb', () => {
  const actions = block(/^ {2}action:/);
  for (const t of tools) {
    const re = new RegExp('- key: ' + t + '\\b[\\s\\S]*?actionVerb: (\\w+)');
    const m = actions.match(re);
    assert.ok(m, t + ' is not defined as an action');
    assert.strictEqual(m[1], 'GET', t + ' must be GET');
  }
});

test('MCP name fits the 30 character limit and app.rovo is within limits', () => {
  const name = mcp.match(/name: "([^"]+)"/)[1];
  assert.ok(name.length <= 30);
  const rovo = block(/^ {2}rovo:\s*$/);
  const tag = rovo.match(/tag: (\S+)/)[1];
  const desc = rovo.match(/description: (.+)/)[1].trim();
  const kws = [...rovo.matchAll(/^\s+- (\S+)\s*$/gm)].map((m) => m[1]);
  assert.ok(tag.length <= 8);
  assert.ok(desc.length <= 100);
  assert.ok(kws.join('').length <= 50);
});