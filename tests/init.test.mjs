import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseChoice, serversFor, applyAnswers, installHint } from '../tools/init.mjs';
import { loadCatalog } from '../tools/compile.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalog = loadCatalog(root);
const run = (args, input = '') => spawnSync(process.execPath, [join(root, 'tools', 'init.mjs'), ...args], { encoding: 'utf8', input });
const tmp = () => mkdtempSync(join(tmpdir(), 'sdlc-init-'));

test('parseChoice: numbers, names, none, and a clear error', () => {
  const a = ['github', 'jira'];
  assert.deepEqual(parseChoice('2', a), ['jira']);
  assert.deepEqual(parseChoice('Jira, github', a), ['jira', 'github']);
  assert.deepEqual(parseChoice('1,1', a), ['github']);
  for (const none of ['', '  ', 'none', 'None', '-']) assert.deepEqual(parseChoice(none, a), []);
  assert.throws(() => parseChoice('3', a), /"3" is not one of: 1\) github, 2\) jira/);
  assert.throws(() => parseChoice('gitlab', a), /not one of/);
});

test('serversFor: one server per need, with suggested values and a token variable name', () => {
  const s = serversFor(catalog, { tracker: ['jira'], knowledge: ['confluence'], host: ['github', 'gitlab'] });
  assert.deepEqual(s.map((x) => x.name), ['atlassian', 'github', 'gitlab']);
  assert.equal(s[0].label, 'Confluence + Jira');
  assert.equal(s[0].url, 'https://mcp.atlassian.com/v2/mcp');
  assert.equal(s[2].url, null, 'GitLab depends on your host, so there is no default URL');
  assert.match(s[2].urlHint, /api\/v4\/mcp/);
  for (const x of s) assert.match(x.tokenEnv, /^[A-Z][A-Z0-9_]*$/);
  assert.deepEqual(serversFor(catalog, { tracker: [], knowledge: ['local-files'], host: [] }), []);
});

test('applyAnswers: sets the options, adds servers, replaces by name, keeps the rest, skips a server with no url', () => {
  const doc = { version: 1, options: { tracker: ['github', 'jira'], other: ['x'] }, integrations: { mcp: [{ name: 'wiki', url: 'https://w.test', tokenEnv: 'WIKI' }, { name: 'atlassian', url: 'https://old.test', tokenEnv: 'OLD', tools: [{ name: 't' }] }], rest: [] } };
  const { doc: next, skipped } = applyAnswers(doc, {
    options: { tracker: ['jira'], knowledge: [], host: ['gitlab'] },
    servers: [{ name: 'atlassian', url: 'https://mcp.atlassian.com/v2/mcp', tokenEnv: 'ATLASSIAN_TOKEN' }, { name: 'gitlab', url: null, tokenEnv: 'GITLAB_MCP_TOKEN' }],
  });
  assert.deepEqual(next.options, { tracker: ['jira'], other: ['x'], knowledge: [], host: ['gitlab'] });
  assert.deepEqual(next.integrations.mcp.map((m) => m.name), ['wiki', 'atlassian']);
  assert.equal(next.integrations.mcp[1].url, 'https://mcp.atlassian.com/v2/mcp');
  assert.deepEqual(next.integrations.mcp[1].tools, [{ name: 't' }], 'tools written by hand are kept');
  assert.deepEqual(skipped, ['gitlab']);
  assert.deepEqual(doc.options.tracker, ['github', 'jira'], 'the input is not changed');
});

test('installHint: a command for each system where there is one, and a download page always', () => {
  assert.equal(installHint('git', 'darwin').command, 'brew install git');
  assert.match(installHint('git', 'win32').command, /^winget install --id Git\.Git/);
  assert.match(installHint('node', 'win32').command, /OpenJS\.NodeJS\.LTS/);
  assert.equal(installHint('node', 'linux').command, null);
  assert.match(installHint('node', 'linux').page, /nodejs\.org/);
});

test('init with flags installs, saves the choices, writes the MCP file and passes the agent checks (Claude)', () => {
  const dir = tmp();
  try {
    const r = run(['--project', dir, '--tool', 'claude', '--tracker', 'jira', '--knowledge', 'confluence', '--host', 'github', '--yes']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const f = JSON.parse(readFileSync(join(dir, '.claude/sdlc/connectors/sdlc.connectors.json'), 'utf8'));
    assert.deepEqual(f.options, { knowledge: ['confluence'], tracker: ['jira'], host: ['github'] });
    assert.deepEqual(f.integrations.mcp.map((m) => m.name), ['atlassian', 'github']);
    const mcp = JSON.parse(readFileSync(join(dir, '.mcp.json'), 'utf8'));
    assert.equal(mcp.mcpServers.atlassian.headers.Authorization, 'Bearer ${ATLASSIAN_TOKEN}');
    assert.match(readFileSync(join(dir, '.claude/agents/planner.md'), 'utf8'), /mcp__atlassian__createJiraIssue/);
    assert.ok(!/mcp__gitlab__/.test(readFileSync(join(dir, '.claude/agents/reviewer.md'), 'utf8')), 'a host that was not chosen gives no tools');
    assert.match(r.stdout, /76\/76 checks passed/);
    assert.match(r.stdout, /ATLASSIAN_TOKEN {2}NOT SET/);
    assert.ok(!/ghp_|github_pat_|sk-ant/.test(r.stdout + JSON.stringify(f)), 'no token anywhere');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('init for Copilot writes the VS Code file with an input prompt, and a server without a url is left for later', () => {
  const dir = tmp();
  try {
    const r = run(['--project', dir, '--tool', 'copilot', '--tracker', 'github', '--knowledge', '', '--host', 'gitlab', '--yes']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const v = JSON.parse(readFileSync(join(dir, '.vscode/mcp.json'), 'utf8'));
    assert.deepEqual(Object.keys(v.servers), ['github']);
    assert.equal(v.servers.github.headers.Authorization, 'Bearer ${input:GITHUB_MCP_TOKEN}');
    assert.match(r.stdout, /no URL yet for: gitlab/);
    assert.match(r.stdout, /64\/64 checks passed/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('init asks the questions when no flag is given, and accepts piped answers', () => {
  const dir = tmp();
  try {
    // project, tool, tracker, knowledge, host, atlassian url (Enter), github url (Enter), install, write
    const r = run([], [dir, 'claude', '2', '1', '1', '', '', 'y', 'y'].join('\n') + '\n');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /tracker: 1\) github {2}2\) jira/);
    const f = JSON.parse(readFileSync(join(dir, '.claude/sdlc/connectors/sdlc.connectors.json'), 'utf8'));
    assert.deepEqual(f.options.tracker, ['jira']);
    assert.equal(f.integrations.mcp.find((m) => m.name === 'atlassian').url, 'https://mcp.atlassian.com/v2/mcp');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('init asks again after a bad answer, and answering no writes nothing', () => {
  const dir = tmp();
  try {
    const r = run(['--project', dir, '--tool', 'claude'], ['9', 'jira', '', '', '', 'n'].join('\n') + '\n');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /"9" is not one of/);
    assert.match(r.stdout, /Stopped\. Nothing was written\./);
    assert.ok(!existsSync(join(dir, '.claude')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('init --dry-run prints the plan and writes nothing, not even the project folder', () => {
  const dir = join(tmp(), 'new-project');
  try {
    const r = run(['--project', dir, '--tool', 'claude', '--tracker', 'jira', '--knowledge', '', '--host', '', '--dry-run', '--yes']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Dry run: nothing was installed or written\./);
    assert.match(r.stdout, /connect {3}atlassian -> https:\/\/mcp\.atlassian\.com\/v2\/mcp/);
    assert.ok(!existsSync(dir));
  } finally { rmSync(dirname(dir), { recursive: true, force: true }); }
});

test('init refuses an unknown tool or option with a message that lists the valid ones', () => {
  const dir = tmp();
  try {
    let r = run(['--project', dir, '--tool', 'vim', '--yes']);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /unknown tool "vim" \(have: claude, copilot\)/);
    r = run(['--project', dir, '--tool', 'claude', '--tracker', 'trello', '--yes']);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /--tracker: "trello" is not one of/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('launchers: init.sh parses, stops with a clear message when Node is missing, and init.cmd checks Node before running the wizard', () => {
  assert.equal(spawnSync('sh', ['-n', join(root, 'init.sh')]).status, 0, 'init.sh is valid shell');
  const r = spawnSync('/bin/sh', [join(root, 'init.sh')], { encoding: 'utf8', env: { PATH: '/nonexistent' }, input: 'n\n' });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /Node is not installed\. This framework needs Node 20 or newer\./);
  assert.match(r.stdout, /nodejs\.org/);
  const cmd = readFileSync(join(root, 'init.cmd'), 'utf8');
  assert.match(cmd, /process\.versions\.node/);
  assert.match(cmd, /winget install --id OpenJS\.NodeJS\.LTS -e/);
  assert.match(cmd, /node tools\\init\.mjs %\*/);
  assert.ok(cmd.indexOf('\n:node_ok') > cmd.indexOf('\n:run'), 'the subroutine sits after the main path');
  assert.ok(!/\bdel\b|rmdir|format /i.test(cmd), 'the launcher deletes nothing');
});

test('/sdlc-agents offers every workflow, including a new project and existing code', () => {
  const body = readFileSync(join(root, 'commands', 'sdlc-agents.md'), 'utf8');
  const desc = JSON.parse(readFileSync(join(root, 'commands', 'sdlc-agents.json'), 'utf8')).description;
  for (const w of ['greenfield', 'brownfield', 'feature', 'bug', 'hotfix', 'refactor', 'spike', 'release']) assert.ok(body.includes(w), `the command body names ${w}`);
  assert.match(desc, /new project, existing code/);
  assert.match(JSON.parse(readFileSync(join(root, 'roles', 'sdlc-router', 'role.json'), 'utf8')).description, /new project, existing code/);
});
