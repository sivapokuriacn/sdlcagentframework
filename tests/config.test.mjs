import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, loadCatalog, validateConfig, resolveModules, applyModuleBlocks, configWarnings, selectedConnectors } from '../tools/compile.mjs';
import { listTargets } from '../tools/compile.mjs';
import { buildPackage, unzip } from '../tools/pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = loadConfig(root);
const files = (cfg, target = 'claude') => unzip(buildPackage(root, target, cfg).zip);
const agentText = (m) => [...m].filter(([k]) => /^\.(claude|github)\/agents\//.test(k)).map(([, v]) => v.toString('utf8')).join('\n');

test('the shipped config is valid and every skill belongs to the catalog', () => {
  assert.deepEqual(validateConfig(root, base), []);
  const cat = loadCatalog(root);
  const cataloged = new Set([
    ...Object.keys(cat.core.skills),
    ...['stacks', 'domains'].flatMap((k) => Object.values(cat[k]).flatMap((m) => Object.keys(m.skills ?? {}))),
  ]);
  const onDisk = readdirSync(join(root, 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  for (const s of onDisk) assert.ok(cataloged.has(s), `skills/${s} is not in modules.json`);
  for (const s of cataloged) assert.ok(existsSync(join(root, 'skills', s, 'SKILL.md')), `modules.json lists ${s} but skills/${s}/SKILL.md is missing`);
});

test('every stack-* and domain-* memory tag names a module in the catalog', () => {
  const cat = loadCatalog(root);
  for (const r of readdirSync(join(root, 'roles'))) {
    const mem = JSON.parse(readFileSync(join(root, 'roles', r, 'memories.json'), 'utf8')).memories;
    for (const t of mem.flatMap((m) => m.tags ?? [])) {
      const m = /^(stack|domain)-(.+)$/.exec(t);
      if (m) assert.ok(cat[m[1] === 'stack' ? 'stacks' : 'domains'][m[2]], `${r}: tag "${t}" has no module`);
    }
  }
});

test('validateConfig rejects unknown tools, stacks and domains', () => {
  assert.match(validateConfig(root, { ...base, tools: ['gemini'] }).join(), /unknown tool "gemini"/);
  assert.match(validateConfig(root, { ...base, stacks: ['cobol'] }).join(), /unknown stack "cobol"/);
  assert.match(validateConfig(root, { ...base, domains: ['banking'] }).join(), /unknown domain "banking"/);
  assert.match(validateConfig(root, { ...base, tools: [] }).join(), /at least 1/);
  assert.match(validateConfig(root, { ...base, tracker: ['trello'] }).join(), /tracker: unknown option "trello"/);
  assert.match(validateConfig(root, { ...base, knowledge: ['wiki'] }).join(), /unknown option "wiki"/);
  assert.match(validateConfig(root, { ...base, host: ['svn'] }).join(), /host: unknown option/);
  assert.match(validateConfig(root, { ...base, scenarios: ['party'] }).join(), /scenarios: unknown option/);
  assert.deepEqual(validateConfig(root, { ...base, tracker: ['jira'], host: ['gitlab'], identity: ['okta'], knowledge: ['google-drive', 'local-files'], scenarios: ['bugfix', 'release'] }), []);
});

test('no stacks and no domains: the package has no stack or domain skills, pointers or workflow lines', () => {
  const m = files({ ...base, stacks: [], domains: [] });
  for (const s of ['spring-boot-backend', 'react-frontend', 'retail-order-management']) {
    assert.ok(![...m.keys()].some((k) => k.includes(`/skills/${s}/`)), `${s} skill shipped`);
    assert.ok(!agentText(m).includes(s), `${s} still referenced by an agent`);
    assert.ok(!m.get('.claude/sdlc/WORKFLOW.md').toString().includes(s), `${s} still in WORKFLOW.md`);
    assert.ok(!m.get('.sdlc-agents/starter/CLAUDE.md').toString().includes(s), `${s} still in the starter CLAUDE.md`);
  }
  assert.ok(m.has('.claude/skills/spec-driven-development/SKILL.md'));
  assert.ok(m.has('.claude/skills/org-engineering-standards/SKILL.md'));
  assert.equal([...m.keys()].filter((k) => /^\.claude\/agents\//.test(k)).length, readdirSync(join(root, 'roles')).length);
});

test('one stack selected: only its skill and pointers appear', () => {
  const m = files({ ...base, stacks: ['react'], domains: [] });
  assert.ok(m.has('.claude/skills/react-frontend/SKILL.md'));
  assert.ok(!m.has('.claude/skills/spring-boot-backend/SKILL.md'));
  assert.match(agentText(m), /react-frontend/);
  assert.ok(!/spring-boot-backend/.test(agentText(m)));
});

test('the same config works for the copilot target and the manifest records the choice', () => {
  const cfg = { ...base, stacks: ['spring-boot'], domains: [] };
  const m = files(cfg, 'copilot');
  assert.ok(m.has('.github/skills/spring-boot-backend/SKILL.md'));
  assert.ok(!m.has('.github/skills/react-frontend/SKILL.md'));
  const rec = JSON.parse(m.get('.sdlc-agents/MANIFEST.json').toString()).config;
  assert.deepEqual([rec.stacks, rec.domains], [['spring-boot'], []]);
  assert.deepEqual(Object.keys(rec), ['stacks', 'domains', 'tracker', 'knowledge', 'host', 'identity', 'scenarios']);
});

test('resolveModules lists enabled skills in a stable order', () => {
  const a = [...resolveModules(root, base).enabled.keys()];
  assert.deepEqual(a, [...resolveModules(root, base).enabled.keys()]);
  assert.ok(a.includes('spring-boot-backend') && a.includes('retail-order-management'));
});

test('starter instructions keep the chosen stack lines and no markers', () => {
  const m = files({ ...base, stacks: ['react'], domains: [] });
  const t = m.get('.sdlc-agents/starter/CLAUDE.md').toString();
  assert.match(t, /react-frontend/);
  assert.ok(!/spring-boot|gradlew|retail/i.test(t));
  assert.ok(!/<!-- (if:|endif)/.test(t));
  const full = files(base).get('.sdlc-agents/starter/CLAUDE.md').toString();
  assert.match(full, /spring-boot-backend/);
  assert.match(full, /retail-order-management/);
  assert.ok(!/<!-- (if:|endif)/.test(full));
});

test('applyModuleBlocks rejects unknown tags and unbalanced blocks', () => {
  const known = ['stack-a'];
  assert.equal(applyModuleBlocks('x\n<!-- if:stack-a -->\ny\n<!-- endif -->\nz', [], known), 'x\ny\nz');
  assert.equal(applyModuleBlocks('x\n<!-- if:stack-a -->\ny\n<!-- endif -->\nz', ['stack-a'], known), 'x\nz');
  assert.throws(() => applyModuleBlocks('<!-- if:stack-b -->\n<!-- endif -->', [], known), /unknown module tag/);
  assert.throws(() => applyModuleBlocks('<!-- if:stack-a -->\ny', [], known), /not closed/);
  assert.throws(() => applyModuleBlocks('<!-- endif -->', [], known), /endif without/);
});

test('every option in the catalog validates, and choices that build nothing yet are called out', () => {
  const cat = loadCatalog(root);
  for (const [axis, values] of Object.entries(cat.options)) {
    for (const v of values) assert.deepEqual(validateConfig(root, { ...base, [axis]: [v] }), [], `${axis}=${v}`);
  }
  assert.deepEqual(validateConfig(root, { ...base, stacks: ['node', 'python'], domains: ['supply-chain'] }), []);
  const w = configWarnings(root, { ...base, stacks: ['node'], domains: ['supply-chain'], tracker: ['jira'] }).join('\n');
  assert.match(w, /stack "node" is planned/);
  assert.match(w, /domain "supply-chain" is planned/);
  assert.match(w, /connector config only, no agents or docs yet: tracker, knowledge, host/);
  assert.match(w, /not built yet: identity$/m);
  assert.ok(!/scenarios/.test(w), 'scenarios now build workflows');
  assert.equal(configWarnings(root, { ...base, tools: ['claude'], stacks: [], domains: [], tracker: [], knowledge: [], host: ['github'], identity: [] }).join(), 'connector config only, no agents or docs yet: host');
  assert.deepEqual(configWarnings(root, { ...base, tools: ['claude'], stacks: [], domains: [], tracker: [], knowledge: [], host: [], identity: [] }), []);
  assert.match(configWarnings(root, base).join('\n'), /copilot: hooks are not supported for this tool yet, so 2 hook\(s\) were skipped/);
});

test('sdlc.config.json lists every accepted option, kept in step with the catalog', () => {
  const cat = loadCatalog(root);
  const expected = { tools: listTargets(root), stacks: Object.keys(cat.stacks), domains: Object.keys(cat.domains), ...cat.options };
  assert.deepEqual(base.$options, expected, 'update $options in sdlc.config.json to match modules.json and targets/');
});

const none = { ...base, tracker: [], knowledge: [], host: [] };
const servers = (m, file, key) => Object.keys(JSON.parse(m.get(`.sdlc-agents/starter/${file}`).toString())[key]);

test('connector config follows the chosen options, one entry per server', () => {
  assert.deepEqual(selectedConnectors(root, { ...none, tracker: ['jira'], knowledge: ['confluence'] }).map((c) => c.server), ['atlassian']);
  assert.deepEqual(selectedConnectors(root, { ...none, tracker: ['github'], host: ['github'] }).map((c) => c.server), ['github']);
  assert.deepEqual(selectedConnectors(root, { ...none, knowledge: ['local-files'] }), []);
  assert.deepEqual(selectedConnectors(root, base).map((c) => c.server), ['atlassian', 'azure-devops', 'bitbucket', 'github', 'gitlab', 'google-drive', 'sharepoint']);
});

test('the example connector files and the setup guide are generated from the config', () => {
  const cfg = { ...none, tracker: ['jira'], knowledge: ['confluence', 'sharepoint'] };
  const c = files(cfg);
  assert.deepEqual(servers(c, '.mcp.json.example', 'mcpServers'), ['atlassian', 'sharepoint']);
  const g = files(cfg, 'copilot');
  assert.deepEqual(servers(g, '.vscode/mcp.json.example', 'servers'), ['atlassian', 'sharepoint']);
  const inputs = JSON.parse(g.get('.sdlc-agents/starter/.vscode/mcp.json.example').toString()).inputs.map((i) => i.id);
  assert.deepEqual(inputs, ['TBD_ATLASSIAN_TOKEN', 'TBD_SHAREPOINT_TOKEN']);
  const guide = c.get('.sdlc-agents/starter/docs/reference/mcp-setup.md').toString();
  assert.match(guide, /\| Confluence \+ Jira \| atlassian \| project \| TBD/);
  assert.match(guide, /\| SharePoint \(Microsoft 365\) \| sharepoint \|/);
  assert.ok(!guide.includes('{{connector_rows}}'));
  assert.ok(!/google-drive|gitlab|azure-devops/.test(c.get('.sdlc-agents/starter/.mcp.json.example').toString()));
});

test('no connector selected: no example file and the guide says so', () => {
  const c = files({ ...none, knowledge: ['local-files'] });
  assert.ok(!c.has('.sdlc-agents/starter/.mcp.json.example'));
  assert.match(c.get('.sdlc-agents/starter/docs/reference/mcp-setup.md').toString(), /no connector selected/);
});

test('every connector in the catalog belongs to a real option', () => {
  const cat = loadCatalog(root);
  for (const [axis, opts] of Object.entries(cat.connectors)) {
    for (const o of Object.keys(opts)) assert.ok(cat.options[axis].includes(o), `connectors.${axis}.${o} is not an option`);
  }
});

test('tracker choice decides which publish procedure the planner gets; the workflow step works for each', () => {
  const planner = (cfg) => files(cfg).get('.claude/agents/planner.md').toString();
  const both = planner({ ...base, tracker: ['github', 'jira'] });
  assert.ok(both.includes('**Publish stories to GitHub issues**') && both.includes('**Publish stories to Jira**'));
  const jira = planner({ ...base, tracker: ['jira'] });
  assert.ok(jira.includes('**Publish stories to Jira**') && !jira.includes('Publish stories to GitHub issues') && !jira.includes('ask which repository and which project number'));
  const gh = planner({ ...base, tracker: ['github'] });
  assert.ok(gh.includes('Publish stories to GitHub issues') && !gh.includes('Publish stories to Jira'));
  for (const t of [['jira'], ['github'], []]) assert.ok(planner({ ...base, tracker: t }).includes('**Publish stories to the tracker**'));
  assert.match(jira, /mcp__atlassian__createJiraIssue/);
});

test('path rules follow the chosen stacks and use each tool\'s own scoping field', () => {
  const both = files({ ...base, stacks: ['spring-boot', 'react'] });
  assert.ok(both.has('.claude/rules/sdlc-spring-boot.md') && both.has('.claude/rules/sdlc-react.md'));
  assert.match(both.get('.claude/rules/sdlc-react.md').toString(), /^---\npaths:\n  - "\*\*\/\*\.tsx"/);
  const one = files({ ...base, stacks: ['react'] });
  assert.ok(one.has('.claude/rules/sdlc-react.md') && ![...one.keys()].some((k) => k.includes('spring-boot') && k.includes('rules')));
  assert.ok(![...files({ ...base, stacks: [] }).keys()].some((k) => k.startsWith('.claude/rules/')));
  const co = files({ ...base, stacks: ['spring-boot'] }, 'copilot');
  assert.match(co.get('.github/instructions/sdlc-spring-boot.instructions.md').toString(), /^---\ndescription: .*\napplyTo: "\*\*\/src\/main\/java\/\*\*,/);
});

test('models: role defaults go to Claude, the config can override them, Copilot gets no model line', () => {
  const m = (cfg, role, target = 'claude') => files(cfg, target).get(target === 'claude' ? `.claude/agents/${role}.md` : `.github/agents/${role}.agent.md`).toString();
  assert.match(m(base, 'architect'), /\nmodel: opus\n/);
  assert.match(m(base, 'sdlc-router'), /\nmodel: haiku\n/);
  assert.ok(!/\nmodel:/.test(m(base, 'engineer')));
  assert.match(m({ ...base, models: { engineer: 'sonnet', architect: 'inherit' } }, 'engineer'), /\nmodel: sonnet\n/);
  assert.match(m({ ...base, models: { architect: 'inherit' } }, 'architect'), /\nmodel: inherit\n/);
  assert.ok(![...files(base, 'copilot').entries()].some(([k, v]) => k.includes('/agents/') && /\nmodel:/.test(v.toString())));
  assert.ok(validateConfig(root, { ...base, models: { nobody: 'opus' } }).some((e) => /unknown role "nobody"/.test(e)));
  assert.ok(validateConfig(root, { ...base, models: { engineer: 'gpt' } }).length > 0);
});
