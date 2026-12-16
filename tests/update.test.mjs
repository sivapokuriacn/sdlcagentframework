import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { detectTool, planUpdate, configDiff, recordedBundle } from '../tools/update.mjs';
import { loadTarget } from '../tools/compile.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GIT = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, ...GIT }, ...opts });
const update = (args, opts = {}) => sh('node', [join(root, 'tools', 'update.mjs'), ...args], opts);

// A project with the agents installed and committed, one agent file made stale, and one file of the team's own work.
function project(tool = 'claude') {
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-update-'));
  assert.equal(sh('node', [join(root, 'tools', 'install.mjs'), dir, '--target', tool]).status, 0);
  sh('git', ['-C', dir, 'init', '-q']); sh('git', ['-C', dir, 'add', '-A']); sh('git', ['-C', dir, 'commit', '-qm', 'init']);
  return dir;
}

test('detectTool finds the install, needs --tool when both exist, and says what to do when none exists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-detect-'));
  assert.match(detectTool(dir).error, /Run init\.sh/);
  mkdirSync(join(dir, '.claude', 'sdlc'), { recursive: true });
  assert.deepEqual(detectTool(dir), { tool: 'claude' });
  mkdirSync(join(dir, '.github', 'sdlc'), { recursive: true });
  assert.match(detectTool(dir).error, /--tool/);
  assert.deepEqual(detectTool(dir, 'copilot'), { tool: 'copilot' });
  rmSync(join(dir, '.github'), { recursive: true });
  assert.match(detectTool(dir, 'copilot').error, /no copilot install/);
  rmSync(dir, { recursive: true });
});

test('planUpdate lists a changed framework file and a missing one, and ignores the team\'s connector file and edited starter files', () => {
  const dir = project();
  const target = loadTarget(root, 'claude');
  const pkg = join(root, 'packages', 'claude');
  assert.deepEqual(planUpdate(pkg, dir, target), { changed: [], added: [] });
  writeFileSync(join(dir, '.claude/agents/engineer.md'), 'stale');
  rmSync(join(dir, '.claude/agents/reviewer.md'));
  writeFileSync(join(dir, '.claude/sdlc/connectors/sdlc.connectors.json'), '{"mine":true}');
  writeFileSync(join(dir, 'CLAUDE.md'), 'my own project facts');
  const p = planUpdate(pkg, dir, target);
  assert.deepEqual(p.changed, ['.claude/agents/engineer.md']);
  assert.deepEqual(p.added, ['.claude/agents/reviewer.md']);
  rmSync(dir, { recursive: true });
});

test('--dry-run shows the change and writes nothing', () => {
  const dir = project();
  writeFileSync(join(dir, '.claude/agents/engineer.md'), 'stale');
  const r = update([dir, '--dry-run']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /changed 1:\n\s+\.claude\/agents\/engineer\.md/);
  assert.match(r.stdout, /Dry run: nothing was written/);
  assert.equal(readFileSync(join(dir, '.claude/agents/engineer.md'), 'utf8'), 'stale');
  rmSync(dir, { recursive: true });
});

test('an update commits the team\'s work first, restores the agent, keeps the team\'s files and passes the agent checks', () => {
  const dir = project();
  writeFileSync(join(dir, '.claude/agents/engineer.md'), 'stale');
  writeFileSync(join(dir, 'notes.txt'), 'my work');
  const claudeMd = readFileSync(join(dir, 'CLAUDE.md'), 'utf8') + '\nMy own project facts.\n';
  writeFileSync(join(dir, 'CLAUDE.md'), claudeMd);
  const conn = join(dir, '.claude/sdlc/connectors/sdlc.connectors.json');
  const connBefore = readFileSync(conn, 'utf8');
  const r = update([dir, '--yes', '--no-pull']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /committed/);
  assert.match(r.stdout, /76\/76 checks passed/);
  assert.match(sh('git', ['-C', dir, 'log', '--oneline']).stdout, /Before SDLC agents update/);
  assert.match(readFileSync(join(dir, '.claude/agents/engineer.md'), 'utf8'), /^---\nname: engineer/);
  assert.equal(readFileSync(join(dir, 'notes.txt'), 'utf8'), 'my work');
  assert.equal(readFileSync(join(dir, 'CLAUDE.md'), 'utf8'), claudeMd);
  assert.equal(readFileSync(conn, 'utf8'), connBefore);
  assert.match(r.stdout, /git commit -m "Update SDLC agents" && git push/); // printed for the team to run
  assert.ok(!/git\(\s*[^)]*'push'|run\(\s*'git',\s*\[[^\]]*'push'/.test(readFileSync(join(root, 'tools', 'update.mjs'), 'utf8')), 'update.mjs must never run git push');
  rmSync(dir, { recursive: true });
});

test('answering no leaves the team\'s changes uncommitted, and a relative folder is read from where the launcher ran', () => {
  const dir = project();
  writeFileSync(join(dir, 'notes.txt'), 'my work');
  const r = update([dir.split('/').pop(), '--no-pull'], { input: 'n\n', env: { ...process.env, ...GIT, SDLC_CALLER_DIR: dirname(dir) } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /not committed/);
  assert.doesNotMatch(sh('git', ['-C', dir, 'log', '--oneline']).stdout, /Before SDLC/);
  rmSync(dir, { recursive: true });
});

test('a Copilot project is updated with the Copilot package', () => {
  const dir = project('copilot');
  writeFileSync(join(dir, '.github/agents/engineer.agent.md'), 'stale');
  const r = update([dir, '--yes', '--no-pull']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /64\/64 checks passed/);
  assert.match(readFileSync(join(dir, '.github/agents/engineer.agent.md'), 'utf8'), /^---/);
  rmSync(dir, { recursive: true });
});

test('it refuses a missing folder and a folder with no install, with a message that says what to do', () => {
  assert.match(update([join(tmpdir(), 'sdlc-no-such-folder'), '--yes']).stderr, /project folder not found/);
  const empty = mkdtempSync(join(tmpdir(), 'sdlc-empty-'));
  const r = update([empty, '--yes']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Run init\.sh/);
  assert.equal(existsSync(join(empty, '.claude')), false);
  rmSync(empty, { recursive: true });
});

test('launchers: update.sh parses and passes the caller\'s folder on, and update.cmd does the same before it changes folder', () => {
  assert.equal(sh('sh', ['-n', join(root, 'update.sh')]).status, 0);
  const s = readFileSync(join(root, 'update.sh'), 'utf8');
  assert.ok(s.indexOf('SDLC_CALLER_DIR') < s.indexOf('cd "$(dirname'));
  assert.match(s, /exec node tools\/update\.mjs "\$@"/);
  const c = readFileSync(join(root, 'update.cmd'), 'utf8');
  assert.ok(c.indexOf('SDLC_CALLER_DIR') < c.indexOf('cd /d'));
  assert.match(c, /node tools\\update\.mjs %\*/);
});

test('configDiff reports what the framework now ships that the project did not get, per axis', () => {
  assert.deepEqual(configDiff({ stacks: ['a', 'b'], host: ['github'] }, { stacks: ['a', 'c'], host: ['github'], tracker: ['jira'] }),
    [{ axis: 'stacks', added: ['c'], removed: ['b'] }, { axis: 'tracker', added: ['jira'], removed: [] }]);
  assert.deepEqual(configDiff({ a: ['x'] }, { a: ['x'] }), []);
  assert.deepEqual(configDiff(null, null), []);
});

test('a bundle install is recorded, and an update keeps to that bundle instead of adding every agent back', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-bundle-'));
  assert.equal(sh('node', [join(root, 'tools', 'install.mjs'), dir, '--target', 'claude', '--bundle', 'foundation']).status, 0);
  assert.equal(recordedBundle(dir), 'foundation');
  sh('git', ['-C', dir, 'init', '-q']); sh('git', ['-C', dir, 'add', '-A']); sh('git', ['-C', dir, 'commit', '-qm', 'init']);
  const agents = () => readdirSync(join(dir, '.claude/agents')).sort();
  const before = agents();
  assert.ok(before.length < 11, `bundle should be a subset, got ${before.length}`);
  writeFileSync(join(dir, '.claude/agents/engineer.md'), 'stale');
  const r = update([dir, '--yes', '--no-pull']);
  assert.match(r.stdout, /Bundle: foundation/);
  assert.deepEqual(agents(), before);
  assert.match(readFileSync(join(dir, '.claude/agents/engineer.md'), 'utf8'), /^---\nname: engineer/);
  // a plain install clears the record
  sh('node', [join(root, 'tools', 'install.mjs'), dir, '--target', 'claude']);
  assert.equal(recordedBundle(dir), null);
  assert.match(update([dir, '--bundle', 'nope', '--yes', '--no-pull']).stderr, /unknown bundle "nope"/);
  rmSync(dir, { recursive: true });
});

test('when git has no identity, the update says how to set it instead of printing a bare git error', () => {
  const dir = project();
  writeFileSync(join(dir, 'our-work.txt'), 'uncommitted\n');
  const env = { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'sdlc-nohome-')), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.useConfigOnly', GIT_CONFIG_VALUE_0: 'true' };
  for (const k of ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL', 'EMAIL']) delete env[k];
  const r = spawnSync('node', [join(root, 'tools', 'update.mjs'), dir, '--yes', '--no-pull'], { encoding: 'utf8', env });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr + r.stdout, /does not know who you are/);
  assert.match(r.stderr + r.stdout, /config user\.name/);
  assert.match(r.stderr + r.stdout, /config user\.email/);
  rmSync(dir, { recursive: true });
});
