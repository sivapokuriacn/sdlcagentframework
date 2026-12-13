import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAndCompile, loadTarget, checkSubagents, validateRole, listRoles } from '../tools/compile.mjs';
import { buildPackage, unzip } from '../tools/pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const lead = readJson('roles/sdlc-lead/role.json');
const others = listRoles(root).filter((r) => r !== 'sdlc-lead');

test('sdlc-lead may start every other role and nothing else', () => {
  assert.deepEqual([...lead.subagents].sort(), others);
});

test('sdlc-router is read-only, starts no agents, and plans only', () => {
  const r = readJson('roles/sdlc-router/role.json');
  assert.deepEqual(r.tools, ['Read', 'Grep', 'Glob']);
  assert.ok(!(r.subagents ?? []).length);
  const titles = readJson('roles/sdlc-router/memories.json').memories.map((m) => m.title);
  for (const t of ['Plan only, never run', 'List only agents you found', 'List the agents', 'Sequence a task']) assert.ok(titles.includes(t), t);
  assert.ok(lead.subagents.includes('sdlc-router'));
});

test('sdlc-lead is read-only: no Write, Edit or Bash', () => {
  for (const t of ['Write', 'Edit', 'Bash', 'NotebookEdit']) assert.ok(!lead.tools.includes(t), `lead has ${t}`);
});

test('only sdlc-lead has subagents, so nothing nests', () => {
  for (const r of others) assert.ok(!(readJson(`roles/${r}/role.json`).subagents ?? []).length, `${r} has subagents`);
});

test('claude gets Agent(...) with the named roles, copilot gets the agent tool and an agents list', () => {
  const c = loadAndCompile(root, 'sdlc-lead', { target: loadTarget(root, 'claude') }).content;
  assert.match(c, new RegExp(`^tools: Read, Grep, Glob, Agent\\(${lead.subagents.join(', ')}\\)$`, 'm'));
  const g = loadAndCompile(root, 'sdlc-lead', { target: loadTarget(root, 'copilot') }).content;
  assert.match(g, /^tools: \['read', 'search', 'agent'\]$/m);
  assert.match(g, new RegExp(`^agents: \\[${lead.subagents.map((n) => `'${n}'`).join(', ')}\\]$`, 'm'));
  assert.ok(!/^agents:/m.test(c), 'claude must not get an agents line');
});

test('other roles are unchanged by the subagent support', () => {
  const c = loadAndCompile(root, 'spec', { target: loadTarget(root, 'claude') }).content;
  assert.doesNotMatch(c, /Agent\(/);
  const g = loadAndCompile(root, 'spec', { target: loadTarget(root, 'copilot') }).content;
  assert.doesNotMatch(g, /^agents:/m);
});

test('checkSubagents rejects self, unknown roles and nesting', () => {
  const names = ['a', 'b', 'c'];
  assert.deepEqual(checkSubagents({ name: 'a', subagents: ['b', 'c'] }, names, ['a']), []);
  assert.match(checkSubagents({ name: 'a', subagents: ['a'] }, names, []).join(), /cannot start itself/);
  assert.match(checkSubagents({ name: 'a', subagents: ['zzz'] }, names, []).join(), /unknown role "zzz"/);
  assert.match(checkSubagents({ name: 'a', subagents: ['b'] }, names, ['b']).join(), /cannot start subagents/);
});

test('the role schema accepts subagents and still rejects a wildcard tool', () => {
  const schema = readJson('schema/role.schema.json');
  assert.deepEqual(validateRole(lead, schema), []);
  assert.match(validateRole({ ...lead, subagents: ['Bad Name'] }, schema).join(), /does not match/);
  assert.match(validateRole({ ...lead, tools: ['Agent(*)'] }, schema).join(), /wildcard/);
});

test('sdlc-lead keeps its safeguards as anti-traits and ships in both packages', () => {
  const mem = readJson('roles/sdlc-lead/memories.json').memories.filter((m) => m.type === 'anti-trait').map((m) => m.title);
  for (const t of ['Never do a stage yourself', 'Stop at every gate', 'Verify the file, not the claim', 'Subagents do not see this chat']) assert.ok(mem.includes(t), t);
  for (const [t, dir, ext] of [['claude', '.claude/agents', '.md'], ['copilot', '.github/agents', '.agent.md']]) {
    const files = unzip(buildPackage(root, t).zip);
    assert.ok(files.has(`${dir}/sdlc-lead${ext}`), t);
    assert.equal([...files.keys()].filter((k) => k.startsWith(`${dir}/`)).length, readdirSync(join(root, 'roles')).length);
  }
});

test('the router looks in each tool\'s own agents folder', () => {
  const c = loadAndCompile(root, 'sdlc-router', { target: loadTarget(root, 'claude') }).content;
  const g = loadAndCompile(root, 'sdlc-router', { target: loadTarget(root, 'copilot') }).content;
  assert.match(c, /Glob \.claude\/agents\/\*\.md\./);
  assert.match(g, /Glob \.github\/agents\/\*\.agent\.md\./);
  assert.ok(!g.includes('.claude/') && !c.includes('.github/'));
});
