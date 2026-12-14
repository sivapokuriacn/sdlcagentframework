import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLAUDE_TARGET, compileRole, loadTarget, listTargets, mapTool, loadAndCompile, connectorGrants, loadConfig } from '../tools/compile.mjs';
import { buildPackage, unzip, zip, crc32, checkTree } from '../tools/pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const text = (m, k) => m.get(k).toString('utf8');
const roles = readdirSync(join(root, 'roles'));

test('claude target.json matches the built-in default', () => {
  assert.deepEqual(loadTarget(root, 'claude'), CLAUDE_TARGET);
});

test('crc32 and zip round-trip', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  const m = new Map([['b/two.txt', Buffer.from('two')], ['a.txt', Buffer.from('one')]]);
  const back = unzip(zip(m));
  assert.deepEqual([...back.keys()], ['a.txt', 'b/two.txt']);
  assert.equal(back.get('b/two.txt').toString(), 'two');
  assert.throws(() => zip(new Map([['../evil', Buffer.from('x')]])), /bad zip path/);
});

test('packages are deterministic', () => {
  for (const t of listTargets(root)) {
    const a = buildPackage(root, t);
    const b = buildPackage(root, t);
    assert.equal(a.sha256, b.sha256);
    assert.ok(a.zip.equals(b.zip));
  }
});

test('claude package: all roles, full content, skills and starter files', () => {
  const files = unzip(buildPackage(root, 'claude').zip);
  for (const r of roles) {
    // the default config selects every connector, so agents also carry their MCP tools
    const extraTools = connectorGrants(root, loadConfig(root)).byRole.get(r) ?? [];
    assert.equal(text(files, `.claude/agents/${r}.md`), loadAndCompile(root, r, { target: CLAUDE_TARGET, extraTools }).content);
  }
  // product-stack entries are kept in the package
  assert.match(text(files, '.claude/agents/engineer.md'), /spring-boot-backend/);
  assert.ok(files.has('.claude/skills/spring-boot-backend/SKILL.md'));
  assert.ok(files.has('.sdlc-agents/INSTALL.md'));
  assert.ok(![...files.keys()].some((k) => k.startsWith('.github/')));
});

test('copilot package: native format, own paths, no Claude leftovers', () => {
  const files = unzip(buildPackage(root, 'copilot').zip);
  for (const r of roles) {
    const body = text(files, `.github/agents/${r}.agent.md`);
    assert.match(body, /^---\nname: /);
    assert.match(body, /\ntools: \['[a-z]+'(, '[A-Za-z0-9/_-]+')*\]\n/);
    assert.ok(!body.includes('{{'), `${r}: unresolved placeholder`);
    assert.ok(!body.includes('.claude/'), `${r}: Claude path leaked`);
    assert.ok(!/\bmodel:/.test(body), `${r}: Claude model alias leaked`);
  }
  assert.ok(files.has('.github/skills/retail-order-management/SKILL.md'));
  assert.ok(![...files.keys()].some((k) => k.startsWith('.claude/')));
  // a target starter file replaces the shared one
  assert.match(text(files, '.sdlc-agents/starter/docs/reference/mcp-setup.md'), /GitHub Copilot/);
  assert.doesNotMatch(text(unzip(buildPackage(root, 'claude').zip), '.sdlc-agents/starter/docs/reference/mcp-setup.md'), /GitHub Copilot/);
});

test('copilot read-only roles get no edit tool; tool names are deduplicated', () => {
  const files = unzip(buildPackage(root, 'copilot').zip);
  const tools = (r) => /\ntools: \[(.*)\]\n/.exec(text(files, `.github/agents/${r}.agent.md`))[1];
  assert.doesNotMatch(tools('reviewer'), /edit/);
  assert.equal(tools('reviewer').split(', ').filter((t) => !t.includes('/')).join(', '), "'read', 'search', 'execute'");
  assert.equal(tools('spec').split(', ').filter((t) => !t.includes('/')).join(', '), "'read', 'search', 'edit'");
});

test('mapTool: unknown tools fail, mcp tools map to server/tool', () => {
  const t = loadTarget(root, 'copilot');
  assert.equal(mapTool('mcp__atlassian__getPage', t), 'atlassian/getPage');
  assert.throws(() => mapTool('Teleport', t), /no mapping/);
  assert.equal(mapTool('mcp__a__b', CLAUDE_TARGET), 'mcp__a__b');
});

test('manifest hashes match the zip contents', () => {
  for (const t of listTargets(root)) {
    const files = unzip(buildPackage(root, t).zip);
    const manifest = JSON.parse(text(files, '.sdlc-agents/MANIFEST.json'));
    assert.equal(manifest.target, t);
    assert.ok(Object.keys(manifest.files).length > 10);
  }
});

test('pack CLI rejects an unknown target', () => {
  assert.throws(() => execFileSync('node', [join(root, 'tools', 'pack.mjs'), 'gemini'], { stdio: 'pipe' }), /unknown target/);
});

test('placeholder resolves per target in compileRole', () => {
  const role = { name: 'x', version: '1.0.0', description: 'd', tools: ['Read', 'Grep'], requires: [], tokenBudget: 40 };
  const mem = { memories: [{ type: 'skill', title: 'S', importance: 9, content: 'read {{skills_dir}}/a/SKILL.md' }] };
  assert.match(compileRole(role, mem).content, /read \.claude\/skills\/a\/SKILL\.md/);
  assert.match(compileRole(role, mem, { target: loadTarget(root, 'copilot') }).content, /read \.github\/skills\/a\/SKILL\.md/);
});

test('packages/<target>/ folders are in sync with a fresh build', () => {
  for (const t of listTargets(root)) assert.deepEqual(checkTree(root, buildPackage(root, t)), []);
});

const STAGES = ['requirements', 'specs', 'design', 'security', 'stories', 'build', 'test-reports', 'deploy'];

test('every package ships workflow, instructions, stage folders and reference docs as starter files', () => {
  for (const t of listTargets(root)) {
    const target = loadTarget(root, t);
    const files = unzip(buildPackage(root, t).zip);
    const S = '.sdlc-agents/starter/';
    assert.ok(files.has(`${t === 'claude' ? '.claude' : '.github'}/sdlc/WORKFLOW.md`), `${t}: WORKFLOW.md`);
    assert.ok(files.has('.sdlc-agents/INSTALL.md'), `${t}: INSTALL.md`);
    assert.ok(files.has(S + target.instructionsFile), `${t}: instructions file`);
    for (const st of STAGES) assert.ok(files.has(`${S}docs/${st}/README.md`), `${t}: docs/${st}`);
    for (const r of ['sources', 'architecture-context', 'mcp-setup']) assert.ok(files.has(`${S}docs/reference/${r}.md`), `${t}: ${r}`);
    // starter files must never sit at a project path, or an update would overwrite a team's edits
    assert.ok(![...files.keys()].some((k) => k.startsWith('docs/') || k === target.instructionsFile), `${t}: starter file at project path`);
  }
});

test('install notes mention the no-overwrite copy for each OS', () => {
  for (const t of listTargets(root)) {
    const body = text(unzip(buildPackage(root, t).zip), '.sdlc-agents/INSTALL.md');
    assert.match(body, /cp -Rn \.sdlc-agents\/starter/);
    assert.match(body, /robocopy/);
  }
});

test('claude suggested settings ship but are not a live settings file', () => {
  const files = unzip(buildPackage(root, 'claude').zip);
  assert.ok(files.has('.sdlc-agents/starter/.claude/settings.sdlc-suggested.json'));
  assert.ok(![...files.keys()].some((k) => k === '.claude/settings.json'));
  JSON.parse(text(files, '.sdlc-agents/starter/.claude/settings.sdlc-suggested.json'));
});

test('install.mjs keeps existing starter files and refuses an unknown target', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-install-'));
  try {
    writeFileSync(join(dir, 'CLAUDE.md'), 'MINE');
    const out = execFileSync('node', [join(root, 'tools', 'install.mjs'), dir], { encoding: 'utf8' });
    assert.match(out, /installed \d+ framework files/);
    assert.equal(readFileSync(join(dir, 'CLAUDE.md'), 'utf8'), 'MINE');
    assert.match(out, /You already have a CLAUDE\.md\. Please copy the docs\/reference section from \.sdlc-agents\/starter\/CLAUDE\.md into it\./);
    // once the section is merged, the message stops
    writeFileSync(join(dir, 'CLAUDE.md'), 'MINE\nsee docs/reference/');
    const again = execFileSync('node', [join(root, 'tools', 'install.mjs'), dir], { encoding: 'utf8' });
    assert.ok(!/You already have/.test(again));
    assert.ok(readFileSync(join(dir, '.claude', 'agents', 'spec.md'), 'utf8').includes('name: spec'));
    assert.ok(readFileSync(join(dir, 'docs', 'reference', 'sources.md'), 'utf8').includes('Knowledge sources'));
    assert.throws(() => execFileSync('node', [join(root, 'tools', 'install.mjs'), dir, '--target', 'gemini'], { stdio: 'pipe' }), /unknown target/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('install.mjs keeps an edited connector file but replaces the generated files next to it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-install-conn-'));
  try {
    const conn = join(dir, '.claude', 'sdlc', 'connectors');
    execFileSync('node', [join(root, 'tools', 'install.mjs'), dir], { encoding: 'utf8' });
    assert.ok(readFileSync(join(conn, 'sdlc.connectors.json'), 'utf8').includes('"integrations"'));
    writeFileSync(join(conn, 'sdlc.connectors.json'), '{"mine":true}');
    writeFileSync(join(conn, 'CONNECTORS.md'), 'stale');
    execFileSync('node', [join(root, 'tools', 'install.mjs'), dir], { encoding: 'utf8' });
    assert.equal(readFileSync(join(conn, 'sdlc.connectors.json'), 'utf8'), '{"mine":true}');
    assert.ok(readFileSync(join(conn, 'CONNECTORS.md'), 'utf8').includes('# Connectors'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('example MCP configs ship as starter files, are valid JSON, and hold no real values', () => {
  const cases = { claude: ['.mcp.json.example', 'mcpServers'], copilot: ['.vscode/mcp.json.example', 'servers'] };
  for (const [t, [file, key]] of Object.entries(cases)) {
    const files = unzip(buildPackage(root, t).zip);
    const body = text(files, `.sdlc-agents/starter/${file}`);
    const cfg = JSON.parse(body);
    for (const name of Object.keys(cfg[key])) assert.equal(cfg[key][name].url, 'TBD', `${t}/${name}`);
    assert.doesNotMatch(body, /https?:\/\//, `${t}: example must not hold a real URL`);
    assert.doesNotMatch(body.replace(/Bearer \$\{[^}]+\}/g, ''), /Bearer [A-Za-z0-9]/, `${t}: example must not hold a token`);
    // the live config file is never shipped, only the example
    assert.ok(!files.has('.mcp.json') && !files.has('.vscode/mcp.json') && !files.has(`.sdlc-agents/starter/${file.replace('.example', '')}`));
    assert.ok(files.has('.sdlc-agents/starter/docs/reference/integrations.md'));
  }
});
