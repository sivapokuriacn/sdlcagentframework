import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, loadCatalog, loadWorkflows, checkWorkflow, workflowSummary, workflowTables, listRoles } from '../tools/compile.mjs';
import { buildPackage, unzip } from '../tools/pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = loadConfig(root);
const schema = JSON.parse(readFileSync(join(root, 'schema', 'workflow.schema.json'), 'utf8'));
const roleProcs = Object.fromEntries(listRoles(root).map((r) => [r, JSON.parse(readFileSync(join(root, 'roles', r, 'memories.json'), 'utf8')).memories.filter((m) => m.type === 'procedure').map((m) => m.title)]));
const all = loadWorkflows(root, base);
const feature = all.find((w) => w.name === 'feature');

test('the scenario options are exactly the workflow files, and every workflow loads', () => {
  const files = readdirSync(join(root, 'workflows')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  assert.deepEqual([...loadCatalog(root).options.scenarios].sort(), files);
  assert.deepEqual(all.map((w) => w.name).sort(), files);
});

test('every step names a real agent and a procedure that agent has', () => {
  for (const w of all) for (const s of w.steps) {
    assert.ok(roleProcs[s.agent], `${w.name}/${s.id}: ${s.agent}`);
    assert.ok(roleProcs[s.agent].includes(s.procedure), `${w.name}/${s.id}: ${s.agent} has no "${s.procedure}"`);
  }
});

test('checkWorkflow reports unknown agents, procedures, folders and repeated ids', () => {
  const step = { id: 'a', agent: 'spec', procedure: 'Write a spec', reads: ['x'], writes: 'docs/specs/{slug}.md' };
  const w = { name: 'x', mode: 'both', description: 'd', slug: 's', useWhen: 'when you need it for a test', before: ['b'], doneWhen: ['d'], example: 'e.g. x', steps: [step] };
  assert.deepEqual(checkWorkflow(w, schema, roleProcs), []);
  assert.match(checkWorkflow({ ...w, steps: [{ ...step, agent: 'nobody' }] }, schema, roleProcs).join(), /not a role/);
  assert.match(checkWorkflow({ ...w, steps: [{ ...step, procedure: 'Make tea' }] }, schema, roleProcs).join(), /has no procedure "Make tea"/);
  assert.match(checkWorkflow({ ...w, steps: [{ ...step, writes: 'docs/notes/{slug}.md' }] }, schema, roleProcs).join(), /unknown folder "docs\/notes\/"/);
  assert.match(checkWorkflow({ ...w, steps: [step, step] }, schema, roleProcs).join(), /appears twice/);
  assert.match(checkWorkflow({ ...w, mode: 'sideways' }, schema, roleProcs).join(), /must be one of/);
});

test('greenfield and brownfield each end in the architecture context, and brownfield starts with the survey', () => {
  const g = all.find((w) => w.name === 'greenfield');
  const b = all.find((w) => w.name === 'brownfield');
  assert.equal(g.mode, 'greenfield');
  assert.equal(b.mode, 'brownfield');
  for (const w of [g, b]) assert.ok(w.steps.some((s) => s.procedure === 'Fill in the architecture context' && s.writes === 'docs/reference/architecture-context.md'), w.name);
  assert.equal(b.steps[0].procedure, 'Survey existing code');
  assert.ok(g.steps.some((s) => s.procedure === 'Scaffold a project'));
});

test('the scenarios key chooses which workflows ship, in WORKFLOW.md and as commands', () => {
  const cfg = { ...base, scenarios: ['bugfix', 'spike'] };
  const files = unzip(buildPackage(root, 'claude', cfg).zip);
  const wf = files.get('.claude/sdlc/WORKFLOW.md').toString();
  assert.match(wf, /\]\(workflows\/bugfix\.md\)/);
  assert.match(wf, /\]\(workflows\/spike\.md\)/);
  assert.ok(!/\]\(workflows\/(greenfield|brownfield|feature|release)\.md\)/.test(wf));
  const docs = [...files.keys()].filter((k) => k.startsWith('.claude/sdlc/workflows/')).sort();
  assert.deepEqual(docs, ['.claude/sdlc/workflows/bugfix.md', '.claude/sdlc/workflows/spike.md']);
  const cmds = [...files.keys()].filter((k) => /^\.claude\/commands\/sdlc-(greenfield|brownfield|feature|bugfix|hotfix|refactor|spike|release)\.md$/.test(k)).sort();
  assert.deepEqual(cmds, ['.claude/commands/sdlc-bugfix.md', '.claude/commands/sdlc-spike.md']);
  assert.ok(!wf.includes('{{'));
});

test('no scenarios: no workflow commands and no workflow tables, and the build still works', () => {
  const files = unzip(buildPackage(root, 'copilot', { ...base, scenarios: [] }).zip);
  assert.ok(![...files.keys()].some((k) => /prompts\/sdlc-(feature|bugfix)/.test(k)));
  assert.ok(!files.get('.github/sdlc/WORKFLOW.md').toString().includes('{{'));
});

test('the conductor and router carry a summary of the chosen workflows, and nothing else duplicates it', () => {
  const files = unzip(buildPackage(root, 'claude').zip);
  for (const a of ['sdlc-lead', 'sdlc-router']) {
    const t = files.get(`.claude/agents/${a}.md`).toString();
    for (const w of all) assert.ok(t.includes(`${w.name} (`), `${a} lacks ${w.name}`);
    assert.ok(!t.includes('{{'));
  }
  const small = unzip(buildPackage(root, 'claude', { ...base, scenarios: ['feature'] }).zip).get('.claude/agents/sdlc-router.md').toString();
  assert.ok(small.includes('feature (') && !small.includes('bugfix ('));
});

test('workflowSummary and workflowTables are pure and fill in the slug', () => {
  assert.equal(workflowSummary(all), workflowSummary(all));
  assert.match(workflowTables([feature]), /docs\/requirements\/<feature>\.md/);
  assert.ok(!workflowTables(all).includes('{slug}'));
});

test('every docs path a workflow writes is one the roles are allowed to write', () => {
  const allowed = {
    'product-manager': /^docs\/requirements\//, spec: /^docs\/specs\//, architect: /^docs\/(design\/|reference\/architecture-context\.md)/,
    'ux-designer': /^docs\/design\/ui-/, 'security-engineer': /^docs\/security\//, planner: /^docs\/stories\//, 'qa-engineer': /^docs\/test-reports\//,
    'devops-engineer': /^docs\/deploy\//, engineer: /^docs\/build\//,
  };
  for (const w of all) for (const s of w.steps) {
    const docs = (s.writes.match(/docs\/[^\s,;)]+/g) ?? []);
    if (!allowed[s.agent]) continue;
    for (const d of docs) assert.match(d, allowed[s.agent], `${w.name}/${s.id}: ${s.agent} writes ${d}`);
  }
});

test('each workflow gets its own file with the same sections, and no placeholders are left', () => {
  const files = unzip(buildPackage(root, 'claude').zip);
  for (const w of all) {
    const t = files.get(`.claude/sdlc/workflows/${w.name}.md`).toString();
    for (const h of ['## Use it when', '## Before you start', '## Steps', '## Done when', '## Example']) assert.ok(t.includes(h), `${w.name} lacks ${h}`);
    assert.ok(t.includes(`/sdlc-${w.name} ${w.example}`), w.name);
    assert.ok(!t.includes('{{') && !t.includes('{slug}'), w.name);
    assert.equal((t.match(/^\| \d+ \|/gm) || []).length, w.steps.length, w.name);
    assert.ok(files.get(`.claude/commands/sdlc-${w.name}.md`).toString().includes(`.claude/sdlc/workflows/${w.name}.md`), w.name);
  }
});

test('every review step writes a verdict file and every failing step returns to an earlier step', () => {
  for (const w of all) for (const s of w.steps) {
    if (s.procedure === 'Review a change') assert.equal(s.writes, 'docs/reviews/{slug}.md', `${w.name}/${s.id}`);
    if (s.procedure === 'Review screens against the design') assert.match(s.writes, /^docs\/design\/ui-.*-review\.md$/, `${w.name}/${s.id}`);
    if (s.onFail) assert.ok(w.steps.findIndex((x) => x.id === s.onFail) < w.steps.findIndex((x) => x.id === s.id), `${w.name}/${s.id}`);
  }
  const loops = (n) => all.find((w) => w.name === n).steps.filter((s) => s.onFail).map((s) => `${s.id}>${s.onFail}`);
  assert.deepEqual(loops('greenfield'), ['review>scaffold', 'ui-review>scaffold', 'test>scaffold']);
  assert.deepEqual(loops('bugfix'), ['review>fix', 'ui-review>fix', 'regression>fix']);
});

test('checkWorkflow rejects an onFail that does not name an earlier step', () => {
  const w = JSON.parse(JSON.stringify(feature));
  w.steps[0].onFail = 'build';
  assert.ok(checkWorkflow(w, schema, roleProcs).some((e) => /onFail "build" must name an earlier step/.test(e)));
});

test('greenfield writes a spec before the plan and sets up the pipeline after review and test', () => {
  const ids = all.find((w) => w.name === 'greenfield').steps.map((s) => s.id);
  assert.ok(ids.indexOf('specify') < ids.indexOf('plan'));
  assert.ok(ids.indexOf('pipeline') > ids.indexOf('test') && ids.indexOf('test') > ids.indexOf('review'));
});

test('every workflow command and file carries step 0, intake, --auto, the fix loop and the records', () => {
  const dir = join(root, 'packages', 'claude', '.claude');
  for (const w of all) {
    for (const f of [`commands/sdlc-${w.name}.md`, `sdlc/workflows/${w.name}.md`]) {
      const t = readFileSync(join(dir, f), 'utf8');
      for (const re of [/Step 0, preflight/, /Intake/, /--auto/, /Fix loop/, /docs\/approvals\//, /docs\/reviews\//]) assert.match(t, re, `${f} ${re}`);
    }
  }
  assert.match(readFileSync(join(dir, 'commands', 'sdlc-feature.md'), 'utf8'), /\*\*deploy\*\*.*always stop for my approval, even with --auto/);
});

test('every workflow asks once at the start whether to approve each step or run all, and --auto / --manual skip the question', () => {
  const dir = join(root, 'packages', 'claude', '.claude');
  for (const w of all) {
    const t = readFileSync(join(dir, 'commands', `sdlc-${w.name}.md`), 'utf8');
    assert.match(t, /approve after every step, or run all steps and stop only for blockers and major steps/, w.name);
    assert.match(t, /Skip that one question when the request contains --auto \(run all\) or --manual \(approve every step\)/, w.name);
    assert.match(t, /If I do not choose, approve every step/, w.name);
    assert.match(t, /Do not ask again during the run/, w.name);
  }
});

test('every workflow command tells the conductor to read with Read and Grep and to have an agent run any command, not to run Bash itself', () => {
  const dir = join(root, 'packages', 'claude', '.claude');
  for (const w of all) {
    for (const f of [`commands/sdlc-${w.name}.md`, `sdlc/workflows/${w.name}.md`]) {
      const t = readFileSync(join(dir, f), 'utf8');
      assert.match(t, /you are the conductor, not the engineer/, f);
      assert.match(t, /never inspect files or test results with Bash, python, sed or a heredoc/, f);
      assert.match(t, /start the engineer, qa-engineer or devops-engineer agent to run it/, f);
    }
  }
});

test('every workflow that ships code ends in a deployment step that always stops for approval', () => {
  for (const name of ['greenfield', 'feature', 'bugfix', 'hotfix', 'refactor', 'release']) {
    const w = JSON.parse(readFileSync(join(root, 'workflows', `${name}.json`), 'utf8'));
    const last = w.steps.at(-1);
    assert.equal(last.agent, 'devops-engineer', name);
    assert.match(last.writes, /^docs\/deploy\//, name);
    assert.equal(last.pause, true, `${name}: the last step pauses`);
  }
});

test('screens are designed before they are built, and every frontend agent is told how screens must look', () => {
  const w = (n) => JSON.parse(readFileSync(join(root, 'workflows', `${n}.json`), 'utf8'));
  for (const [name, id, doc] of [['feature', 'ui-design', 'docs/design/ui-{slug}.md'], ['greenfield', 'ui', 'docs/design/ui-foundation.md']]) {
    const steps = w(name).steps;
    const ui = steps.find((s) => s.id === id);
    assert.equal(ui.agent, 'ux-designer', name);
    assert.equal(ui.procedure, 'Design the screens');
    assert.equal(ui.writes, doc);
    assert.ok(ui.when, `${name}: the screen design is conditional`);
    assert.ok(steps.findIndex((s) => s.id === id) < steps.findIndex((s) => s.id === 'build' || s.id === 'scaffold'), `${name}: before the code is written`);
  }
  for (const r of ['engineer', 'reviewer', 'qa-engineer', 'ux-designer']) {
    const m = JSON.parse(readFileSync(join(root, 'roles', r, 'memories.json'), 'utf8')).memories;
    assert.ok(m.some((x) => /ui-design|Design the screens/.test(x.content) && /ui-guide/.test(x.content)), `${r} reads the UI guide`);
  }
  assert.ok(readFileSync(join(root, 'skills/ui-design/SKILL.md'), 'utf8').includes('docs/reference/ui-guide.md'));
  assert.ok(readFileSync(join(root, 'shared/starter/docs/reference/ui-guide.md'), 'utf8').includes('Component library'));
  assert.ok(!/Place Order|retail|cart|checkout/i.test(readFileSync(join(root, 'skills/react-frontend/SKILL.md'), 'utf8')), 'the React skill is not tied to one business');
});
