import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runContracts } from '../tools/eval.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { contracts } = JSON.parse(readFileSync(join(root, 'evals', 'contracts.json'), 'utf8'));
const failing = (c) => runContracts(root, [c]).filter((r) => !r.ok);

test('every behavior contract passes on every built package', () => {
  const results = runContracts(root, contracts);
  const failed = results.filter((r) => !r.ok).map((r) => `${r.id} [${r.target}] ${r.agent}: ${r.problems.join('; ')}`);
  assert.deepEqual(failed, []);
  assert.ok(results.length >= contracts.length * 2 - 1, 'each contract runs on the packages it applies to');
});

test('contracts have an id, a reason and a known check, and ids are unique', () => {
  const ids = contracts.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of contracts) {
    assert.match(c.id, /^[a-z][a-z0-9-]+$/);
    assert.ok(c.why && c.why.length > 15, `${c.id}: say why it matters`);
    assert.ok(['no-wildcard', 'tool-absent', 'tool-present', 'tools-only', 'text-present', 'text-absent', 'bash-has-rule', 'only-agents-may-have', 'mcp-write-needs-approval-rule', 'no-secrets', 'instructions-contain'].includes(c.check), `${c.id}: ${c.check}`);
  }
});

test('the checks can fail: a contract that is wrong is reported, with the agent and the reason', () => {
  const f1 = failing({ id: 'x-tool', agents: ['spec'], check: 'tool-absent', tools: ['Write'], why: 'a test of the check itself' });
  assert.deepEqual(f1.map((r) => r.agent), ['spec', 'spec']);
  assert.match(f1[0].problems[0], /has the Write tool/);
  assert.ok(failing({ id: 'x-present', agents: ['reviewer'], check: 'tool-present', tools: ['Edit'], why: 'a test of the check itself' }).length === 2);
  assert.ok(failing({ id: 'x-only', agents: ['planner'], check: 'tools-only', tools: ['Read'], why: 'a test of the check itself' }).length === 2);
  assert.ok(failing({ id: 'x-text', agents: ['spec'], check: 'text-present', text: ['this sentence is nowhere'], why: 'a test of the check itself' }).length === 2);
  assert.ok(failing({ id: 'x-absent', agents: ['spec'], check: 'text-absent', text: ['Read project reference docs'], why: 'a test of the check itself' }).length === 2);
  assert.ok(failing({ id: 'x-bash', agents: ['reviewer'], check: 'only-agents-may-have', tool: 'Bash', allowed: ['engineer'], why: 'a test of the check itself' }).length === 2);
  assert.ok(failing({ id: 'x-instr', check: 'instructions-contain', text: ['nothing like this'], why: 'a test of the check itself' }).length === 2);
  assert.throws(() => runContracts(root, [{ id: 'x', agents: 'all', check: 'nonsense', why: 'a test of the check itself' }]), /unknown check/);
  assert.throws(() => runContracts(root, [{ id: 'x', agents: { withTool: 'Bash' }, check: 'no-wildcard', why: 'ok', targets: ['claude'] }, { id: 'y', agents: 7, check: 'no-wildcard', why: 'a test of the check itself' }]), /bad agents selector/);
});

test('the Bash rule is checked on the constraints, so an agent with Bash and no rule is caught', () => {
  const ok = runContracts(root, [{ id: 'bash', agents: { withTool: 'Bash' }, check: 'bash-has-rule', why: 'a test of the check itself' }]);
  const who = [...new Set(ok.map((r) => r.agent))].sort();
  assert.deepEqual(who, ['devops-engineer', 'engineer', 'planner', 'qa-engineer', 'reviewer', 'security-engineer']);
  assert.ok(ok.every((r) => r.ok));
});

// ---------- the same contracts, shipped into a project ----------

import { mkdtempSync, mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { loadConfig } from '../tools/compile.mjs';
import { buildPackage, unzip } from '../tools/pack.mjs';

const S = '.sdlc-agents/starter/';
function installed(target) {
  const files = unzip(buildPackage(root, target).zip);
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-eval-'));
  for (const [rel, data] of files) {
    const to = rel.startsWith(S) ? rel.slice(S.length) : rel;
    mkdirSync(dirname(join(dir, to)), { recursive: true });
    writeFileSync(join(dir, to), data);
  }
  return dir;
}
const GUIDE = { claude: '.claude/sdlc', copilot: '.github/sdlc' };
const AGENTS = { claude: '.claude/agents/reviewer.md', copilot: '.github/agents/reviewer.agent.md' };
const runIn = (dir, target, extra = [], cwd = dir) => spawnSync(process.execPath, [join(dir, GUIDE[target], 'evals', 'run.mjs'), ...extra], { cwd, encoding: 'utf8', env: { PATH: process.env.PATH } });

test('a project can check its installed agents: both packages pass, from any folder', () => {
  for (const t of ['claude', 'copilot']) {
    const dir = installed(t);
    const r = runIn(dir, t, [], tmpdir());
    assert.equal(r.status, 0, `${t}: ${r.stderr}`);
    assert.match(r.stdout, /checks passed for 12 agents \(0 failed, 0 warnings\)/);
  }
});

test('a project check fails when an installed agent breaks a contract, and names the agent and the reason', () => {
  for (const [t, from, to] of [['claude', /^tools: Read, Grep, Glob, Bash/m, 'tools: Read, Grep, Glob, Bash, Edit'], ['copilot', /^tools: \['read', 'search', 'execute'/m, "tools: ['read', 'search', 'execute', 'edit'"]]) {
    const dir = installed(t);
    const p = join(dir, AGENTS[t]);
    writeFileSync(p, readFileSync(p, 'utf8').replace(from, to));
    const r = runIn(dir, t);
    assert.equal(r.status, 1, `${t}: ${r.stdout}`);
    assert.match(r.stderr, /FAIL reviewer-cannot-edit reviewer: .*has the Edit tool/);
    assert.match(r.stderr, /why it matters/);
  }
});

test('a project check finds a token in the connector file without printing it, and wildcard tools', () => {
  const dir = installed('claude');
  const secret = 'ghp_' + 'Ab1'.repeat(12);
  const f = join(dir, '.claude/sdlc/connectors/sdlc.connectors.json');
  writeFileSync(f, JSON.stringify({ integrations: { mcp: [{ name: 'x', tokenEnv: secret }] } }));
  const r = runIn(dir, 'claude');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /sdlc\.connectors\.json contains a GitHub token/);
  assert.ok(!r.stdout.includes(secret) && !r.stderr.includes(secret), 'the token is never printed');
  writeFileSync(f, '{}');
  const a = join(dir, '.claude/agents/spec.md');
  writeFileSync(a, readFileSync(a, 'utf8').replace(/^tools: .*$/m, 'tools: Read, mcp__x__*'));
  assert.match(runIn(dir, 'claude').stderr, /wildcard/);
});

test('a project that kept its own instructions file gets a warning, not a failure, unless --strict', () => {
  const dir = installed('claude');
  writeFileSync(join(dir, 'CLAUDE.md'), 'our own notes');
  const r = runIn(dir, 'claude');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /WARN connector-writes-need-approval .*do not say "waits for a yes"/);
  assert.match(r.stdout, /0 failed, \d+ warnings/);
  const strict = runIn(dir, 'claude', ['--strict']);
  assert.equal(strict.status, 1);
  assert.match(strict.stderr, /FAIL connector-writes-need-approval/);
});

test('a project that installed only some agents is checked on those, and your own contracts can be added', () => {
  const dir = installed('claude');
  for (const r of ['spec', 'architect', 'product-manager']) unlinkSync(join(dir, `.claude/agents/${r}.md`));
  const ok = runIn(dir, 'claude');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /for 9 agents/);
  const extra = join(dir, 'ours.json');
  writeFileSync(extra, JSON.stringify({ contracts: [{ id: 'planner-has-no-edit-either', agents: ['planner'], check: 'tool-absent', tools: ['Write'], why: 'our own rule for the test' }] }));
  const r = runIn(dir, 'claude', ['--extra', extra]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /FAIL planner-has-no-edit-either planner: has the Write tool/);
  assert.equal(spawnSync(process.execPath, [join(dir, '.claude/sdlc/evals/run.mjs')], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH } }).status, 0);
  for (const f of ['reviewer', 'engineer', 'ux-designer']) unlinkSync(join(dir, `.claude/agents/${f}.md`));
  for (const a of ['devops-engineer', 'planner', 'qa-engineer', 'security-engineer', 'sdlc-lead', 'sdlc-router']) unlinkSync(join(dir, `.claude/agents/${a}.md`));
  const none = runIn(dir, 'claude');
  assert.equal(none.status, 2);
  assert.match(none.stderr, /No agents found/);
});

test('the project CI workflow runs the check, and the contracts shipped are the framework\'s own', () => {
  const claude = unzip(buildPackage(root, 'claude').zip);
  const y = claude.get(S + '.github/workflows/sdlc-ci-build.yml').toString();
  assert.match(y, /agent-checks:/);
  assert.match(y, /run: node \.claude\/sdlc\/evals\/run\.mjs/);
  assert.match(unzip(buildPackage(root, 'copilot').zip).get(S + '.github/workflows/sdlc-ci-build.yml').toString(), /run: node \.github\/sdlc\/evals\/run\.mjs/);
  assert.deepEqual(JSON.parse(claude.get('.claude/sdlc/evals/contracts.json').toString()), JSON.parse(readFileSync(join(root, 'evals', 'contracts.json'), 'utf8')));
  const cfg = loadConfig(root);
  const off = unzip(buildPackage(root, 'claude', { ...cfg, integrations: { ...cfg.integrations, ci: [{ name: 'build', stacks: ['react'], evals: false }] } }).zip);
  const yo = off.get(S + '.github/workflows/sdlc-ci-build.yml').toString();
  assert.ok(!/agent-checks|evals\/run/.test(yo) && /react:/.test(yo) && !/spring-boot:/.test(yo));
});
