import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileRole, validateRole } from '../tools/compile.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fx = (f) => readFileSync(join(root, 'tests', 'fixtures', f), 'utf8');
const roleSchema = JSON.parse(readFileSync(join(root, 'schema', 'role.schema.json'), 'utf8'));
const cli = (...args) => execFileSync('node', [join(root, 'tools', 'compile.mjs'), ...args], { encoding: 'utf8' });

test('golden file: fixture compiles to byte-identical output, every time', () => {
  const role = JSON.parse(fx('role.json'));
  const memories = JSON.parse(fx('memories.json'));
  const a = compileRole(role, memories).content;
  const b = compileRole(role, memories).content;
  assert.equal(a, fx('expected.md'));
  assert.equal(a, b);
});

test('determinism: CLI output is identical across runs', () => {
  assert.equal(cli('--stdout', 'engineer', 'reviewer'), cli('--stdout', 'engineer', 'reviewer'));
});

test('excluding a tag on an anti-trait aborts', () => {
  const role = JSON.parse(fx('role.json'));
  const mem = { memories: [{ type: 'anti-trait', title: 'A', content: 'x', tags: ['gone'] }] };
  assert.throws(() => compileRole(role, mem, { excludeTags: ['gone'] }), /tagged for exclusion/);
});

test('anti-traits survive a high --min-importance', () => {
  const memories = JSON.parse(readFileSync(join(root, 'roles', 'reviewer', 'memories.json'), 'utf8')).memories;
  const antiTraits = memories.filter((m) => m.type === 'anti-trait');
  assert.ok(antiTraits.length > 0);
  const out = cli('--min-importance', '10', '--stdout', 'reviewer');
  for (const m of antiTraits) assert.ok(out.includes(`**${m.title}**`), `missing anti-trait: ${m.title}`);
  // Non-anti-trait entries below 10 are dropped.
  assert.ok(!out.includes('## Personality'));
  assert.ok(!out.includes('## Procedures'));
});

test('wildcard tools are rejected', () => {
  const role = JSON.parse(fx('role.json'));
  for (const tools of [['*'], ['Read', 'Bash(*)'], ['mcp__github__*']]) {
    const errs = validateRole({ ...role, tools }, roleSchema);
    assert.ok(errs.length > 0, `expected rejection for ${JSON.stringify(tools)}`);
    assert.match(errs.join('\n'), /wildcard/);
  }
  assert.deepEqual(validateRole(role, roleSchema), []);
});
