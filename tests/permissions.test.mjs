import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { mergePermissions, mergeHooks, applyPermissions } from '../tools/permissions.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GIT = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, ...GIT }, ...opts });
const installed = () => { const d = mkdtempSync(join(tmpdir(), 'sdlc-perm-')); assert.equal(sh('node', [join(root, 'tools', 'install.mjs'), d, '--target', 'claude']).status, 0); return d; };

test('mergePermissions adds new lines once, keeps the project\'s own lines and mode, and leaves other settings alone', () => {
  const sug = { permissions: { allow: ['Bash(a:*)', 'Bash(b:*)'], deny: ['Read(./.env)'], defaultMode: 'acceptEdits' } };
  const a = mergePermissions({ hooks: { x: 1 }, permissions: { allow: ['Bash(b:*)', 'Bash(mine:*)'], defaultMode: 'plan' } }, sug);
  assert.deepEqual(a.settings.permissions.allow, ['Bash(b:*)', 'Bash(mine:*)', 'Bash(a:*)']);
  assert.deepEqual(a.settings.permissions.deny, ['Read(./.env)']);
  assert.equal(a.settings.permissions.defaultMode, 'plan'); // the project's choice wins
  assert.deepEqual(a.settings.hooks, { x: 1 });
  assert.equal(a.added.defaultMode, null);
  const b = mergePermissions(a.settings, sug);
  assert.deepEqual(b.added, { allow: [], ask: [], deny: [], defaultMode: null }); // idempotent
  assert.equal(mergePermissions({}, sug).settings.permissions.defaultMode, 'acceptEdits');
});

test('the shipped suggestion lets the workflows run their routine commands, and never allows git push', () => {
  const d = installed();
  const sug = JSON.parse(readFileSync(join(d, '.sdlc-agents/starter/.claude/settings.sdlc-suggested.json'), 'utf8'));
  for (const l of ['Bash(git add:*)', 'Bash(git commit:*)', 'Bash(java -version:*)', 'Bash(node --version:*)', 'Bash(git rev-parse:*)']) assert.ok(sug.permissions.allow.includes(l), l);
  assert.ok(!sug.permissions.allow.some((l) => /git push/.test(l)));
  assert.ok(sug.permissions.deny.includes('Bash(git push --force:*)'));
  assert.equal(sug.permissions.defaultMode, 'acceptEdits');
  rmSync(d, { recursive: true });
});

test('applyPermissions merges into settings.json next to the hooks, is idempotent, and --dry writes nothing', () => {
  const d = installed();
  const file = join(d, '.claude/settings.json');
  const before = readFileSync(file, 'utf8');
  assert.equal(applyPermissions(d, { dry: true }).changed, true);
  assert.equal(readFileSync(file, 'utf8'), before);
  assert.equal(applyPermissions(d).changed, true);
  const j = JSON.parse(readFileSync(file, 'utf8'));
  assert.ok(j.hooks.PreToolUse.length >= 1, 'hooks kept');
  assert.ok(j.permissions.allow.includes('Bash(git commit:*)'));
  assert.equal(j.permissions.defaultMode, 'acceptEdits');
  assert.equal(applyPermissions(d).changed, false);
  rmSync(d, { recursive: true });
});

test('applyPermissions refuses a settings.json that is not valid JSON, and does nothing when there is no suggestion', () => {
  const d = installed();
  writeFileSync(join(d, '.claude/settings.json'), '{ not json');
  assert.match(applyPermissions(d).skipped, /not valid JSON/);
  assert.equal(readFileSync(join(d, '.claude/settings.json'), 'utf8'), '{ not json');
  const empty = mkdtempSync(join(tmpdir(), 'sdlc-perm-empty-'));
  assert.match(applyPermissions(empty).skipped, /no suggested permissions/);
  rmSync(d, { recursive: true }); rmSync(empty, { recursive: true });
});

test('update.sh --yes applies the permissions, and --no-permissions leaves settings.json alone', () => {
  const run = (d, ...extra) => sh('node', [join(root, 'tools', 'update.mjs'), d, '--yes', '--no-pull', ...extra]);
  const a = installed(); sh('git', ['-C', a, 'init', '-q']); sh('git', ['-C', a, 'add', '-A']); sh('git', ['-C', a, 'commit', '-qm', 'i']);
  const before = readFileSync(join(a, '.claude/settings.json'), 'utf8');
  const r = run(a, '--no-permissions');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /Permissions/);
  assert.equal(readFileSync(join(a, '.claude/settings.json'), 'utf8'), before);
  const r2 = run(a);
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  assert.match(r2.stdout, /Permissions/);
  assert.match(r2.stdout, /every Bash command/);
  assert.match(r2.stdout, /still ask: 15/);
  assert.equal(JSON.parse(readFileSync(join(a, '.claude/settings.json'), 'utf8')).permissions.defaultMode, 'acceptEdits');
  assert.match(run(a).stdout, /already applied/);
  rmSync(a, { recursive: true });
});

test('the agents that run commands are told to edit with the editing tools, and the build commands they use are allowed', () => {
  for (const r of ['engineer', 'qa-engineer', 'devops-engineer']) {
    for (const f of [`packages/claude/.claude/agents/${r}.md`, `packages/copilot/.github/agents/${r}.agent.md`]) {
      assert.match(readFileSync(join(root, f), 'utf8'), /Change files with the Edit and Write tools/, f);
    }
  }
  const d = installed();
  const allow = JSON.parse(readFileSync(join(d, '.sdlc-agents/starter/.claude/settings.sdlc-suggested.json'), 'utf8')).permissions.allow;
  for (const l of ['Bash(export:*)', 'Bash(./gradlew test:*)', 'Bash(./gradlew check:*)', 'Bash(npm ci:*)', 'Bash(grep:*)']) assert.ok(allow.includes(l), l);
  assert.ok(!allow.some((l) => /^Bash\((python3?|sh|bash|cat|node|perl|sed):\*\)$/.test(l)), 'no interpreter or cat that can write a file is allowed');
  rmSync(d, { recursive: true });
});

test('the default allows every Bash command but keeps pushing, merging, publishing and network commands asking; narrow mode allows only the named commands', () => {
  const d = installed();
  const sug = JSON.parse(readFileSync(join(d, '.sdlc-agents/starter/.claude/settings.sdlc-suggested.json'), 'utf8'));
  assert.ok(sug.permissions.allow.includes('Bash'));
  for (const l of ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'MultiEdit']) assert.ok(sug.permissions.allow.includes(l), l);
  assert.ok(sug.permissions.deny.includes('Read(./.env)'), 'reads of .env stay denied');
  for (const l of ['Bash(git push:*)', 'Bash(gh pr merge:*)', 'Bash(npm publish:*)', 'Bash(curl:*)', 'Bash(sudo:*)', 'Bash(terraform apply:*)']) assert.ok(sug.permissions.ask.includes(l), l);
  assert.ok(!sug.permissions.ask.some((l) => sug.permissions.deny.includes(l)));
  for (const l of ['Read(./.env)', 'Bash(git push --force:*)', 'Bash(rm -rf:*)', 'Bash(git reset --hard:*)']) assert.ok(sug.permissions.deny.includes(l), l);
  const broad = mergePermissions({}, sug).settings.permissions;
  assert.ok(broad.allow.includes('Bash') && broad.ask.length === 15);
  const narrow = mergePermissions({}, sug, { narrow: true }).settings.permissions;
  assert.ok(!narrow.allow.includes('Bash') && !narrow.ask && narrow.allow.includes('Bash(git commit:*)') && narrow.allow.includes('Read'));
  assert.ok(narrow.deny.includes('Bash(rm -rf:*)'));
  // applying narrow to a project writes no whole-Bash allow
  const r = applyPermissions(d, { narrow: true });
  assert.equal(r.changed, true);
  assert.ok(!JSON.parse(readFileSync(join(d, '.claude/settings.json'), 'utf8')).permissions.allow.includes('Bash'));
  rmSync(d, { recursive: true });
});

test('mergeHooks wires hooks the project lacks, keeps its own, and applyPermissions does it on an old settings.json', () => {
  const g = (c, m) => ({ matcher: m, hooks: [{ type: 'command', command: c }] });
  const starter = { hooks: { PreToolUse: [g('a', 'Bash'), g('b', 'Bash')] } };
  const r = mergeHooks({ hooks: { PreToolUse: [g('a', 'Bash'), g('mine', 'Edit')] } }, starter);
  assert.deepEqual(r.added, ['b']);
  assert.deepEqual(r.settings.hooks.PreToolUse.map((x) => x.hooks[0].command), ['a', 'mine', 'b']);
  assert.deepEqual(mergeHooks(r.settings, starter).added, []); // idempotent
  const d = installed();
  const file = join(d, '.claude/settings.json');
  const cur = JSON.parse(readFileSync(file, 'utf8'));
  cur.hooks.PreToolUse = cur.hooks.PreToolUse.filter((x) => !JSON.stringify(x).includes('block-shell-scripts'));
  writeFileSync(file, JSON.stringify(cur));
  assert.ok(applyPermissions(d).hooks.some((c) => c.includes('block-shell-scripts')));
  assert.ok(readFileSync(file, 'utf8').includes('block-shell-scripts'));
  assert.deepEqual(applyPermissions(d).hooks, []);
  rmSync(d, { recursive: true });
});
