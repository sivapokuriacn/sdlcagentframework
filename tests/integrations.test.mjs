import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, validateConfig } from '../tools/compile.mjs';
import { buildPackage, unzip } from '../tools/pack.mjs';
import { validateIntegrations, hookScript, restScript, restConnectors } from '../tools/integrations.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = loadConfig(root);
const examples = config['$examples-copy-from-here'];
const full = { ...config, integrations: examples };
const build = (t, c = full) => unzip(buildPackage(root, t, c).zip);
const S = '.sdlc-agents/starter/';
const PF = (guide) => `${guide}/connectors/sdlc.connectors.json`;

test('the shipped config has only the safety hooks and the project-reads approval, and every example in it is valid', () => {
  assert.deepEqual(Object.keys(config.integrations).sort(), ['ci', 'hooks', 'mcp', 'rag', 'rest', 'triggers']);
  assert.deepEqual(config.integrations.hooks, [{ action: 'block-secrets' }, { action: 'block-dangerous-git' }, { action: 'block-shell-scripts' }, { action: 'allow-project-reads' }], 'the three safety hooks are on by default');
  assert.ok(['mcp', 'rest', 'rag', 'triggers'].every((k) => config.integrations[k].length === 0));
  assert.deepEqual(config.integrations.ci, [{ name: 'build', stacks: ['spring-boot', 'python', 'react'] }], 'the build and test workflow is on by default');
  assert.deepEqual(validateIntegrations(examples), []);
  assert.deepEqual(validateConfig(root, full), []);
});

test('validation rejects tokens in place of names, bad URLs, unknown actions and path tricks', () => {
  const bad = (i, re) => assert.match(validateIntegrations(i).join('\n'), re);
  bad({ mcp: [{ name: 'x', url: 'https://a.example', tokenEnv: 'ghp_realtoken123' }] }, /environment variable NAME/);
  bad({ mcp: [{ name: 'x', url: 'http://evil.example', tokenEnv: 'X_TOKEN' }] }, /https/);
  bad({ rest: [{ name: 'r', baseUrl: 'https://a.example', tokenEnv: 'R_TOKEN', calls: [{ name: 'del', method: 'DELETE', path: '/x' }] }] }, /DELETE/);
  bad({ rest: [{ name: 'r', baseUrl: 'https://a.example', tokenEnv: 'R_TOKEN', calls: [{ name: 'a', method: 'GET', path: '/../etc' }] }] }, /path/);
  bad({ hooks: [{ action: 'nuke' }] }, /unknown "nuke"/);
  bad({ hooks: [{ command: 'npm test' }] }, /event/);
  bad({ triggers: [{ name: 't', on: 'issue-labeled', label: "x'; rm", workflow: 'bugfix' }] }, /label/);
  bad({ rag: [{ name: 'w', via: 'mcp', url: 'https://a.example', tokenEnv: 'W_TOKEN' }] }, /tool/);
  bad({ mcp: [{ name: 'dup', command: 'npx' }], triggers: [] , webhooks: [] }, /unknown type/);
  bad({ rest: [{ name: 'same', baseUrl: 'https://a.example', tokenEnv: 'A_TOKEN', calls: [{ name: 'a', method: 'GET', path: '/a' }] }], rag: [{ name: 'same', via: 'rest', url: 'https://b.example', tokenEnv: 'B_TOKEN' }] }, /already used/);
});

test('mcp: servers with values go to the live file, the rest are not written; tokens are only ${ENV} names', () => {
  const c = build('claude');
  const live = JSON.parse(c.get(S + '.mcp.json').toString());
  assert.deepEqual(Object.keys(live.mcpServers), ['atlassian', 'wiki-search']);
  assert.equal(live.mcpServers['wiki-search'].url, 'https://search.example.com/mcp');
  assert.equal(live.mcpServers['wiki-search'].headers.Authorization, 'Bearer ${WIKI_SEARCH_TOKEN}');
  assert.equal(live.mcpServers.atlassian.headers.Authorization, 'Bearer ${ATLASSIAN_TOKEN}');
  assert.ok(!('_comment' in live));
  // the options with no values yet (github, gitlab, sharepoint ...) are left out, and no example file is written
  assert.ok(!('github' in live.mcpServers) && !('gitlab' in live.mcpServers) && !JSON.stringify(live).includes('TBD'));
  assert.ok(!c.has(S + '.mcp.json.example'));
  const all = build('claude', { ...full, tracker: [], knowledge: [], host: [] });
  assert.ok(all.has(S + '.mcp.json') && !all.has(S + '.mcp.json.example'));
  // nothing configured: no MCP file at all
  const none = build('claude', config);
  assert.ok(!none.has(S + '.mcp.json.example') && !none.has(S + '.mcp.json'));
  const co = build('copilot', { ...full, tracker: [], knowledge: [], host: [], integrations: { ...examples, rest: [], mcp: [examples.mcp[0]] } });
  const v = JSON.parse(co.get(S + '.vscode/mcp.json').toString());
  assert.equal(v.servers.atlassian.headers.Authorization, 'Bearer ${input:ATLASSIAN_TOKEN}');
  assert.ok(v.inputs.some((x) => x.id === 'ATLASSIAN_TOKEN' && x.password === true));
});

test('rest: one script per connector, listed in the guide, and allowed in the suggested settings', () => {
  const c = build('claude');
  const script = c.get('.claude/sdlc/connectors/rest/orders-api.mjs').toString();
  assert.match(script, /ORDERS_API_TOKEN/);
  assert.ok(!/[Bb]earer [A-Za-z0-9]{20,}/.test(script));
  assert.ok(c.has('.claude/sdlc/connectors/rest/wiki-search.mjs') === false, 'a rag via mcp has no script');
  const guide = c.get('.claude/sdlc/connectors/CONNECTORS.md').toString();
  assert.match(guide, /node \.claude\/sdlc\/connectors\/rest\/orders-api\.mjs <call>/);
  assert.match(guide, /\| getOrder \| GET \/orders\/\{id\} \|/);
  const sug = JSON.parse(c.get(S + '.claude/settings.sdlc-suggested.json').toString());
  assert.ok(sug.permissions.allow.includes('Bash(node .claude/sdlc/connectors/rest/orders-api.mjs:*)'));
  assert.ok(build('copilot').has('.github/sdlc/connectors/rest/orders-api.mjs'));
});

test('rest script: calls only what is listed, sends the token from the environment, never prints it', async () => {
  const seen = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => { seen.push({ method: req.method, url: req.url, auth: req.headers.authorization, body }); res.setHeader('content-type', 'application/json'); res.end('{"ok":true}'); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-rest-'));
  const [orders] = restConnectors({ rest: [{ name: 'orders-api', baseUrl: base, tokenEnv: 'ORDERS_API_TOKEN', calls: [{ name: 'getOrder', method: 'GET', path: '/orders/{id}' }, { name: 'addNote', method: 'POST', path: '/orders/{id}/notes' }] }] });
  const file = join(dir, 'orders-api.mjs');
  writeFileSync(file, restScript(orders));
  const run = (args, env = { ORDERS_API_TOKEN: 'SECRET-VALUE-1' }) => new Promise((resolve) => {
    const p = spawn(process.execPath, [file, ...args], { env: { PATH: process.env.PATH, ...env } });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => resolve({ code, out, err }));
  });
  try {
    const ok = await run(['getOrder', 'id=A/1', 'expand=items']);
    assert.equal(ok.code, 0);
    assert.match(ok.out, /HTTP 200/);
    assert.ok(!ok.out.includes('SECRET-VALUE-1'));
    assert.deepEqual([seen[0].method, seen[0].url, seen[0].auth], ['GET', '/api/orders/A%2F1?expand=items', 'Bearer SECRET-VALUE-1']);
    await run(['addNote', 'id=7', 'text=hello']);
    assert.deepEqual(JSON.parse(seen[1].body), { text: 'hello' });
    assert.equal(seen[1].url, '/api/orders/7/notes');
    const unknown = await run(['deleteOrder', 'id=1']);
    assert.equal(unknown.code, 2);
    assert.match(unknown.err, /Calls: getOrder, addNote/);
    const noToken = await run(['getOrder', 'id=1'], {});
    assert.equal(noToken.code, 2);
    assert.match(noToken.err, /ORDERS_API_TOKEN/);
    assert.equal(seen.length, 2, 'blocked calls never reached the server');
  } finally { server.close(); }
});

test('rag via rest becomes a search call with the indexes as defaults; via mcp becomes an MCP server', () => {
  const [r] = restConnectors({ rag: [{ name: 'kb', via: 'rest', url: 'https://kb.example.com', tokenEnv: 'KB_TOKEN', indexes: ['wiki', 'runbooks'] }] });
  assert.equal(r.calls[0].name, 'search');
  assert.deepEqual(r.bodyDefaults, { indexes: ['wiki', 'runbooks'] });
  assert.match(restScript(r), /BODY_DEFAULTS = \{\s*"indexes"/);
  const guide = build('claude').get('.claude/sdlc/connectors/CONNECTORS.md').toString();
  assert.match(guide, /\| wiki-search \| .*\(search\)/);
});

test('hooks: scripts block secrets and dangerous git, and allow normal work', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-hook-'));
  const run = (action, tool, args) => {
    const f = join(dir, `${action}.mjs`);
    writeFileSync(f, hookScript(action));
    return spawnSync(process.execPath, [f], { input: JSON.stringify({ tool_name: tool, tool_input: args }), encoding: 'utf8' });
  };
  const blocked = (action, tool, args) => { const r = run(action, tool, args); assert.equal(r.status, 2, JSON.stringify(args)); assert.match(r.stderr, /Blocked/); };
  const allowed = (action, tool, args) => assert.equal(run(action, tool, args).status, 0, JSON.stringify(args));
  const pad = 'x'.repeat(36);
  blocked('block-secrets', 'Write', { file_path: '/p/.env', content: 'A=1' });
  blocked('block-secrets', 'Write', { file_path: '/p/key.pem', content: 'x' });
  blocked('block-secrets', 'Edit', { file_path: '/p/a.js', new_string: `const t = "ghp_${pad}"` });
  blocked('block-secrets', 'Bash', { command: 'echo -----BEGIN RSA PRIVATE KEY----- > k' });
  blocked('block-secrets', 'Bash', { command: 'cat .env' });
  allowed('block-secrets', 'Write', { file_path: '/p/.env.example', content: 'A=' });
  allowed('block-secrets', 'Write', { file_path: '/p/README.md', content: 'use the ORDERS_API_TOKEN variable' });
  allowed('block-secrets', 'Bash', { command: 'cat .env.example' });
  blocked('block-dangerous-git', 'Bash', { command: 'git push --force origin feature' });
  blocked('block-dangerous-git', 'Bash', { command: 'git push origin main' });
  blocked('block-dangerous-git', 'Bash', { command: 'git commit -m x --no-verify' });
  blocked('block-dangerous-git', 'Bash', { command: 'git reset --hard HEAD~3' });
  allowed('block-dangerous-git', 'Bash', { command: 'git push -u origin feature/order-history' });
  allowed('block-dangerous-git', 'Bash', { command: 'git status' });
  for (const command of ["python3 -I - <<'E'\nimport re\nE", 'python3 - <<EOF\nx\nEOF', "python3 -c 'print(1)'", "node -e 'x'", 'sed -i s/a/b/ f', 'perl -pi -e s/a/b/ f']) blocked('block-shell-scripts', 'Bash', { command });
  for (const command of ['python3 -m pytest', 'python3 script.py', 'node tools/x.mjs', './gradlew test --tests X', 'node --version', 'sed -n 1,5p f', "git commit -m \"$(cat <<'EOF'\nmsg\nEOF\n)\""]) allowed('block-shell-scripts', 'Bash', { command });
  allowed('block-shell-scripts', 'Write', { file_path: '/p/a.py', content: 'python3 - <<EOF' });
  allowed('block-dangerous-git', 'Read', { file_path: '/p/a' });
  // allow-project-reads approves in-project reads on stdout and says nothing for secrets or outside paths
  const approves = (tool, args) => { const r = spawnSync(process.execPath, [join(dir, 'allow-project-reads.mjs')], { input: JSON.stringify({ tool_name: tool, tool_input: args, cwd: '/p' }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: '/p' } }); assert.equal(r.status, 0); return r.stdout.includes('"allow"'); };
  writeFileSync(join(dir, 'allow-project-reads.mjs'), hookScript('allow-project-reads'));
  assert.ok(approves('Read', { file_path: '/p/backend/src/test/TokenFactory.java' }));
  assert.ok(approves('Read', { file_path: 'backend/a.java' }));
  assert.ok(approves('Grep', { pattern: 'x' }));
  assert.ok(approves('Glob', { pattern: '**/*.java', path: '/p/backend' }));
  assert.ok(approves('Read', { file_path: '/p/.env.example' }));
  for (const f of ['/etc/passwd', '/p/../q/a.java', '/p/.env', '/p/.env.local', '/p/secrets/k.txt', '/p/keys/a.pem', '/p/.ssh/id_rsa']) assert.ok(!approves('Read', { file_path: f }), f);
});

test('hooks: Claude gets a settings.json starter with grouped hooks and the scripts; Copilot skips them with a warning', () => {
  const c = build('claude');
  const s = JSON.parse(c.get(S + '.claude/settings.json').toString());
  const pre = s.hooks.PreToolUse;
  assert.deepEqual(pre.map((g) => g.matcher), ['Bash', 'Write|Edit|MultiEdit|Bash']);
  assert.match(pre[1].hooks[0].command, /^node "\$CLAUDE_PROJECT_DIR\/\.claude\/sdlc\/hooks\/block-secrets\.mjs"$/);
  assert.equal(s.hooks.PostToolUse[0].hooks[0].command, 'npm run lint --silent');
  assert.ok(c.has('.claude/sdlc/hooks/block-secrets.mjs') && c.has('.claude/sdlc/hooks/block-dangerous-git.mjs'));
  const co = build('copilot');
  assert.ok(![...co.keys()].some((k) => k.includes('/hooks/') || k.endsWith('settings.json')));
  assert.ok(!build('claude', { ...config, integrations: { ...config.integrations, hooks: [] } }).has(S + '.claude/settings.json'));
});

test('triggers: workflow files use only numbers from the event, and Copilot skips them', () => {
  const c = build('claude');
  const label = c.get(S + '.github/workflows/sdlc-label-to-bugfix.yml').toString();
  assert.match(label, /github\.event\.label\.name == 'sdlc:bugfix'/);
  assert.match(label, /commands\/sdlc-bugfix\.md and follow it, with the argument: issue number \$\{\{ github\.event\.issue\.number \}\}/);
  assert.ok(!/github\.event\.issue\.(title|body)/.test(label));
  assert.match(label, /ANTHROPIC_API_KEY/);
  assert.match(label, /id-token: write/);
  assert.match(label, /claude_args: --max-turns 25/);
  const pr = c.get(S + '.github/workflows/sdlc-review-new-prs.yml').toString();
  assert.match(pr, /commands\/sdlc-pr-review\.md and follow it/);
  assert.match(pr, /Never approve, request changes through the CLI, or merge/);
  assert.ok(![...build('copilot').keys()].some((k) => k.includes('.github/workflows') && !k.includes('sdlc-ci-')), 'no trigger workflow for Copilot (CI templates are not tied to a tool)');
  assert.throws(() => build('claude', { ...full, scenarios: ['feature'] }), /workflow "bugfix" is not in scenarios/);
});

test('the default package has the two safety hooks and nothing else new besides the guide', () => {
  const c = build('claude', config);
  const guide = c.get('.claude/sdlc/connectors/CONNECTORS.md').toString();
  assert.match(guide, /`block-secrets`/);
  assert.match(guide, /## REST and search APIs\n\nNone\./);
  assert.ok(c.has('.claude/sdlc/hooks/block-secrets.mjs') && c.has(S + '.claude/settings.json'));
  assert.ok(![...c.keys()].some((k) => k.includes('/connectors/rest/') || (k.includes('.github/workflows') && !k.includes('sdlc-ci-'))));
  assert.deepEqual([...c.keys()].filter((k) => k.includes('.github/workflows')), [S + '.github/workflows/sdlc-ci-build.yml']);
  assert.ok(![...build('copilot', config).keys()].some((k) => k.includes('/hooks/')));
});

// ---------- the project side: one file, sdlc.connectors.json, applied by connect.mjs ----------

import { mkdirSync, readFileSync, existsSync, readdirSync, statSync, unlinkSync } from 'node:fs';

// Install a built package into a fresh folder the way install.mjs does: framework files as they are, starter files
// copied to the project root.
function install(files) {
  const dir = mkdtempSync(join(tmpdir(), 'sdlc-proj-'));
  for (const [rel, data] of files) {
    const to = rel.startsWith(S) ? rel.slice(S.length) : rel;
    mkdirSync(dirname(join(dir, to)), { recursive: true });
    writeFileSync(join(dir, to), data);
  }
  return dir;
}
const tree = (dir, base = dir, out = {}) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) tree(p, base, out);
    else out[p.slice(base.length + 1)] = readFileSync(p, 'utf8');
  }
  return out;
};
const connect = (dir, guide, extra = []) => spawnSync(process.execPath, [join(dir, guide, 'connectors', 'connect.mjs'), ...extra], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH } });
const readJ = (dir, rel) => JSON.parse(readFileSync(join(dir, rel), 'utf8'));

test('the package ships the connector folder with the one project file next to the generated guide', () => {
  const c = build('claude');
  const base = '.claude/sdlc/connectors/';
  for (const f of ['sdlc.connectors.json', 'connect.mjs', 'connect.config.json', 'lib/integrations.mjs', 'CONNECTORS.md']) assert.ok(c.has(base + f), f);
  assert.ok(![...c.keys()].some((k) => k.startsWith(S) && k.includes('sdlc.connectors.json')), 'it is no longer a starter file');
  assert.ok(![...c.keys()].some((k) => k.startsWith('.claude/sdlc/lib/') || k === '.claude/sdlc/connect.mjs' || k === '.claude/sdlc/CONNECTORS.md'), 'nothing is left at the old locations');
  const f = JSON.parse(c.get(base + 'sdlc.connectors.json').toString());
  assert.deepEqual(Object.keys(f.integrations), ['mcp', 'rest', 'rag', 'hooks', 'triggers', 'ci']);
  assert.deepEqual(f.options.tracker, config.tracker);
  assert.ok(build('copilot').has('.github/sdlc/connectors/sdlc.connectors.json'));
});

test('running connect.mjs on the shipped file reproduces what the build already wrote', () => {
  for (const [t, guide] of [['claude', '.claude/sdlc'], ['copilot', '.github/sdlc']]) {
    const files = build(t, full);
    const dir = install(files);
    const before = tree(dir);
    const r = connect(dir, guide);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(tree(dir), before, `${t}: the second pass changed a file`);
    assert.match(r.stdout, /ORDERS_API_TOKEN\s+NOT SET/);
  }
});

test('editing the one file and running the script adds connectors and keeps what the project already had', () => {
  const dir = install(build('claude', config));
  // the project already has its own server and its own settings
  writeFileSync(join(dir, '.mcp.json'), JSON.stringify({ mcpServers: { mine: { type: 'http', url: 'https://mine.example.com' } } }));
  writeFileSync(join(dir, '.claude/settings.json'), JSON.stringify({ permissions: { allow: ['Bash(npm test:*)'] }, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo mine' }] }] } }));
  const f = readJ(dir, PF('.claude/sdlc'));
  f.options = { tracker: ['jira'], knowledge: [], host: [] };
  f.integrations.mcp.push(examples.mcp[0]);
  f.integrations.rest.push(examples.rest[0]);
  f.integrations.hooks.push({ event: 'PostToolUse', matcher: 'Edit|Write', command: 'npm run lint --silent' });
  f.integrations.triggers.push(examples.triggers[1]);
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  const r = connect(dir, '.claude/sdlc');
  assert.equal(r.status, 0, r.stderr);
  const mcp = readJ(dir, '.mcp.json');
  assert.deepEqual(Object.keys(mcp.mcpServers).sort(), ['atlassian', 'mine']);
  assert.equal(mcp.mcpServers.atlassian.headers.Authorization, 'Bearer ${ATLASSIAN_TOKEN}');
  assert.ok(!existsSync(join(dir, '.mcp.json.example')), 'no server is left with TBD, so the stale example is removed');
  assert.ok(existsSync(join(dir, '.claude/sdlc/connectors/rest/orders-api.mjs')));
  const s = readJ(dir, '.claude/settings.json');
  assert.deepEqual(s.permissions.allow, ['Bash(npm test:*)']);
  const pre = s.hooks.PreToolUse.find((g) => g.matcher === 'Bash').hooks.map((h) => h.command);
  assert.ok(pre.includes('echo mine') && pre.some((c) => c.includes('block-dangerous-git')));
  assert.equal(s.hooks.PostToolUse[0].hooks[0].command, 'npm run lint --silent');
  assert.match(readFileSync(join(dir, '.github/workflows/sdlc-review-new-prs.yml'), 'utf8'), /sdlc-pr-review/);
  const again = tree(dir);
  assert.equal(connect(dir, '.claude/sdlc').status, 0);
  assert.deepEqual(tree(dir), again, 'running it twice changes nothing');
});

test('connect.mjs refuses a bad file, writes nothing on --dry-run, and leaves a hand-written workflow alone', () => {
  const dir = install(build('claude', config));
  const before = tree(dir);
  const f = readJ(dir, PF('.claude/sdlc'));
  f.integrations.mcp.push({ name: 'x', url: 'https://x.example.com', tokenEnv: 'sk-ant-real-token-value' });
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  const bad = connect(dir, '.claude/sdlc');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /environment variable NAME/);
  assert.ok(!bad.stderr.includes('sk-ant-real-token-value') && !bad.stdout.includes('sk-ant-real-token-value'), 'a pasted token is never echoed');
  f.integrations.mcp.pop();
  f.integrations.mcp.push(examples.mcp[0]);
  f.integrations.triggers.push(examples.triggers[1]);
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  const snap = tree(dir);
  const dry = connect(dir, '.claude/sdlc', ['--dry-run']);
  assert.equal(dry.status, 0);
  assert.match(dry.stdout, /would write\s+\.mcp\.json/);
  assert.deepEqual(tree(dir), snap, '--dry-run writes nothing');
  mkdirSync(join(dir, '.github/workflows'), { recursive: true });
  writeFileSync(join(dir, '.github/workflows/sdlc-review-new-prs.yml'), 'name: mine\n');
  const kept = connect(dir, '.claude/sdlc');
  assert.match(kept.stdout, /kept\s+\.github\/workflows\/sdlc-review-new-prs\.yml/);
  assert.equal(readFileSync(join(dir, '.github/workflows/sdlc-review-new-prs.yml'), 'utf8'), 'name: mine\n');
  assert.notDeepEqual(tree(dir), before);
});

test('connect.mjs for Copilot skips hooks and triggers and writes the VS Code MCP file with input prompts', () => {
  const dir = install(build('copilot', config));
  const f = readJ(dir, PF('.github/sdlc'));
  f.options = { tracker: [], knowledge: [], host: [] };
  f.integrations.mcp.push(examples.mcp[0]);
  f.integrations.hooks = [{ action: 'block-secrets' }];
  f.integrations.triggers.push(examples.triggers[1]);
  writeFileSync(join(dir, PF('.github/sdlc')), JSON.stringify(f));
  const r = connect(dir, '.github/sdlc');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readJ(dir, '.vscode/mcp.json').servers.atlassian.headers.Authorization, 'Bearer ${input:ATLASSIAN_TOKEN}');
  assert.ok(!existsSync(join(dir, '.claude')) && !existsSync(join(dir, '.github/workflows/sdlc-review-new-prs.yml')), 'no .claude folder and no trigger workflow for Copilot');
});

test('connect.mjs warns about example.com URLs copied from the examples, and ignores the examples block', () => {
  const dir = install(build('claude', config));
  const f = readJ(dir, PF('.claude/sdlc'));
  assert.ok('$examples-copy-from-here' in f && !('$integrationExamples' in f));
  f.integrations.mcp.push({ ...examples.mcp[0], url: 'https://mcp.example.com/atlassian' });
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  const r = connect(dir, '.claude/sdlc');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Warning: mcp "atlassian" still uses an example URL \(https:\/\/mcp\.example\.com\/atlassian\)/);
  f.integrations.mcp[0].url = 'https://mcp.mycompany.com/atlassian';
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  assert.ok(!connect(dir, '.claude/sdlc').stdout.includes('Warning'));
});

test('connect.mjs finds the project from its own location, so it works from any folder', () => {
  const dir = install(build('claude', config));
  const sub = join(dir, 'docs');
  mkdirSync(sub, { recursive: true });
  const f = readJ(dir, PF('.claude/sdlc'));
  f.integrations.mcp.push({ name: 'atlassian', url: 'https://mcp.mycompany.com/a', tokenEnv: 'ATLASSIAN_TOKEN' });
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  const r = spawnSync(process.execPath, [join(dir, '.claude/sdlc/connectors/connect.mjs')], { cwd: sub, encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, '.mcp.json')) && !existsSync(join(sub, '.mcp.json')), 'files land in the project root, not the current folder');
  assert.equal(readJ(dir, '.mcp.json').mcpServers.atlassian.url, 'https://mcp.mycompany.com/a');
});

test('connect.mjs says where the file comes from when it is missing', () => {
  const dir = install(build('claude', config));
  unlinkSync(join(dir, PF('.claude/sdlc')));
  const r = connect(dir, '.claude/sdlc');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /ships with the package at \.claude\/sdlc\/connectors\/sdlc\.connectors\.json/);
});

// ---------- which agents may call which MCP tools ----------

import { connectorGrants } from '../tools/compile.mjs';
const toolsOf = (files, path) => /^tools: (.*)$/m.exec(files.get(path).toString())[1];
const claudeTools = (files, role) => toolsOf(files, `.claude/agents/${role}.md`).split(', ');
const none = { ...config, tracker: [], knowledge: [], host: [] };

test('grants: each agent gets the tools of the connectors that were selected, read and write', () => {
  const g = connectorGrants(root, config).byRole;
  const has = (role, t) => assert.ok((g.get(role) ?? []).includes(t), `${role} should have ${t}`);
  const lacks = (role, t) => assert.ok(!(g.get(role) ?? []).includes(t), `${role} should not have ${t}`);
  has('planner', 'mcp__github__issue_write'); has('planner', 'mcp__atlassian__createJiraIssue'); has('planner', 'mcp__atlassian__getJiraIssue');
  has('spec', 'mcp__atlassian__searchConfluence'); has('spec', 'mcp__atlassian__createConfluenceContent'); has('spec', 'mcp__github__issue_read');
  has('product-manager', 'mcp__atlassian__updateConfluenceContent');
  has('architect', 'mcp__atlassian__getConfluenceContent'); lacks('architect', 'mcp__atlassian__getJiraIssue');
  has('qa-engineer', 'mcp__atlassian__getJiraIssue'); lacks('qa-engineer', 'mcp__atlassian__getConfluenceContent');
  has('reviewer', 'mcp__github__pull_request_read'); has('reviewer', 'mcp__github__add_issue_comment'); lacks('reviewer', 'mcp__github__issue_write');
  has('devops-engineer', 'mcp__github__create_pull_request'); lacks('reviewer', 'mcp__github__create_pull_request');
  has('security-engineer', 'mcp__github__pull_request_read');
  // merging, approving, deleting and pushing files are not granted to anyone
  for (const [role, list] of g) for (const t of list) assert.ok(!/merge_pull_request|pull_request_review_write|delete_file|push_files|actions_run_trigger|delete/i.test(t), `${role}: ${t}`);
  // the conductor and the router call no connector
  assert.ok(!g.has('sdlc-lead') && !g.has('sdlc-router'));
});

test('grants: the build writes the exact names into each agent, in each tool\'s format', () => {
  const c = build('claude', config);
  assert.ok(claudeTools(c, 'planner').includes('mcp__github__issue_write'));
  assert.deepEqual(claudeTools(c, 'planner').slice(0, 5), ['Read', 'Grep', 'Glob', 'Write', 'Bash']);
  assert.equal(toolsOf(c, '.claude/agents/sdlc-router.md'), 'Read, Grep, Glob');
  assert.ok(!/\*/.test(toolsOf(c, '.claude/agents/planner.md')), 'no wildcard');
  const co = build('copilot', config);
  assert.match(toolsOf(co, '.github/agents/planner.agent.md'), /'github\/issue_write'/);
  assert.match(toolsOf(co, '.github/agents/sdlc-lead.agent.md'), /^\['read', 'search', 'agent'\]$/);
});

test('grants: a connector that is not selected gives no agent its tools', () => {
  const c = build('claude', none);
  for (const r of ['planner', 'spec', 'reviewer', 'architect']) assert.ok(!claudeTools(c, r).some((t) => t.startsWith('mcp__')), r);
  const jiraOnly = connectorGrants(root, { ...none, tracker: ['jira'] }).byRole;
  assert.ok(jiraOnly.get('planner').every((t) => t.startsWith('mcp__atlassian__')));
  assert.ok(!jiraOnly.get('spec').some((t) => /Confluence/.test(t)));
  assert.ok(!jiraOnly.has('reviewer'));
});

test('grants: access "read" removes the write tools, and integrations.mcp[].tools adds tools for a role', () => {
  const readOnly = connectorGrants(root, { ...config, integrations: { ...config.integrations, mcp: [{ name: 'github', access: 'read' }] } }).byRole;
  assert.ok(readOnly.get('planner').includes('mcp__github__issue_read') && !readOnly.get('planner').includes('mcp__github__issue_write'));
  assert.ok(readOnly.get('planner').includes('mcp__atlassian__createJiraIssue'), 'only the named server is limited');
  const extra = { ...config, integrations: { ...config.integrations, mcp: [{ name: 'sharepoint', url: 'https://sp.mycompany.com/mcp', tokenEnv: 'SP_TOKEN', tools: [{ name: 'search_files', access: 'read', roles: ['spec'] }, { name: 'upload_file', access: 'write', roles: ['architect'] }] }] } };
  const g = connectorGrants(root, extra).byRole;
  assert.ok(g.get('spec').includes('mcp__sharepoint__search_files') && g.get('architect').includes('mcp__sharepoint__upload_file'));
  assert.ok(!g.get('planner').includes('mcp__sharepoint__search_files'));
  const bad = validateIntegrations({ mcp: [{ name: 's', tools: [{ name: 'x', access: 'admin', roles: ['wizard'] }] }] }, ['spec']);
  assert.match(bad.join('\n'), /"read" or "write"/);
  assert.match(bad.join('\n'), /"wizard" is not a role/);
  assert.match(validateIntegrations({ mcp: [{ name: 's', access: 'all' }] }).join('\n'), /readwrite/);
});

test('grants: a rag server over mcp is read-only for the knowledge roles', () => {
  const g = connectorGrants(root, full).byRole;
  for (const r of ['product-manager', 'spec', 'architect', 'engineer']) assert.ok(g.get(r).includes('mcp__wiki-search__search'), r);
  assert.ok(!g.get('reviewer')?.includes('mcp__wiki-search__search'));
});

test('the guide lists which agent can call which tool, write tools in bold', () => {
  const guide = build('claude', config).get('.claude/sdlc/connectors/CONNECTORS.md').toString();
  assert.match(guide, /\| planner \| .*\*\*mcp__github__issue_write\*\*/);
  assert.match(guide, /\| reviewer \| .*mcp__github__pull_request_read/);
  assert.ok(!/\| sdlc-router \|/.test(guide));
  assert.match(build('claude', none).get('.claude/sdlc/connectors/CONNECTORS.md').toString(), /No agent was given an MCP tool/);
  assert.match(build('copilot', config).get('.github/sdlc/connectors/CONNECTORS.md').toString(), /\*\*github\/issue_write\*\*/);
});

test('connect.mjs changes the agents in a project: it adds the tools, keeps any other tool, and removes its own when an option is dropped', () => {
  const dir = install(build('claude', config));
  const agent = join(dir, '.claude/agents/planner.md');
  const before = readFileSync(agent, 'utf8');
  // the project added its own tool to the planner, and one of another server
  writeFileSync(agent, before.replace(/^tools: (.*)$/m, 'tools: $1, WebFetch, mcp__mine__lookup'));
  const f = readJ(dir, PF('.claude/sdlc'));
  f.options = { tracker: ['jira'], knowledge: [], host: [] };
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  const r = connect(dir, '.claude/sdlc');
  assert.equal(r.status, 0, r.stderr);
  const t = /^tools: (.*)$/m.exec(readFileSync(agent, 'utf8'))[1].split(', ');
  assert.ok(t.includes('WebFetch') && t.includes('mcp__mine__lookup'), 'the project\'s own tools stay');
  assert.ok(t.includes('mcp__atlassian__createJiraIssue') && !t.includes('mcp__github__issue_write'), 'github was dropped, jira kept');
  assert.ok(!t.includes('mcp__atlassian__searchConfluence'), 'confluence tools are not for the planner');
  assert.match(r.stdout, /updated\s+\.claude\/agents\/planner\.md/);
  // running again changes nothing, and --dry-run reports without writing
  const snap = tree(dir);
  assert.equal(connect(dir, '.claude/sdlc').status, 0);
  assert.deepEqual(tree(dir), snap);
  f.options = { tracker: [], knowledge: [], host: [] };
  writeFileSync(join(dir, PF('.claude/sdlc')), JSON.stringify(f));
  const dry = connect(dir, '.claude/sdlc', ['--dry-run']);
  assert.match(dry.stdout, /would update\s+\.claude\/agents\/planner\.md/);
  assert.equal(readFileSync(agent, 'utf8'), snap['.claude/agents/planner.md']);
  connect(dir, '.claude/sdlc');
  const after = /^tools: (.*)$/m.exec(readFileSync(agent, 'utf8'))[1];
  assert.ok(!/mcp__atlassian|mcp__github/.test(after) && /mcp__mine__lookup/.test(after));
});

test('connect.mjs patches Copilot agents in their array format', () => {
  const dir = install(build('copilot', none));
  const f = readJ(dir, PF('.github/sdlc'));
  f.options = { tracker: ['github'], knowledge: [], host: [] };
  writeFileSync(join(dir, PF('.github/sdlc')), JSON.stringify(f));
  assert.equal(connect(dir, '.github/sdlc').status, 0);
  const t = /^tools: (.*)$/m.exec(readFileSync(join(dir, '.github/agents/planner.agent.md'), 'utf8'))[1];
  assert.match(t, /^\['read', 'search', 'edit', 'execute'(, '[^']+')*, 'github\/issue_write'/);
  const lead = /^tools: (.*)$/m.exec(readFileSync(join(dir, '.github/agents/sdlc-lead.agent.md'), 'utf8'))[1];
  assert.equal(lead, "['read', 'search', 'agent']");
});

// ---------- CI templates (opt-in) ----------

import { ciWorkflow } from '../tools/integrations.mjs';

test('ci: on by default, off with an empty list, and an entry writes a read-only build workflow for each stack', () => {
  assert.ok([...build('claude', config).keys()].some((k) => k.includes('sdlc-ci-build.yml')), 'on by default');
  assert.ok(![...build('claude', { ...config, integrations: { ...config.integrations, ci: [] } }).keys()].some((k) => k.includes('sdlc-ci-')), 'an empty list turns it off');
  const c = build('claude', full);
  const y = c.get(S + '.github/workflows/sdlc-ci-build.yml').toString();
  assert.match(y, /^# Generated from the "build" ci entry in \.claude\/sdlc\/connectors\/sdlc\.connectors\.json/);
  assert.match(y, /name: sdlc-ci-build/);
  assert.match(y, /push:\n {4}branches: \['main'\]\n {2}pull_request:\n {4}branches: \['main'\]/);
  assert.match(y, /permissions:\n {2}contents: read/);
  assert.match(y, /java-version: '25'/);
  assert.match(y, /run: \.\/gradlew build/);
  assert.match(y, /node-version: '20'/);
  assert.match(y, /npm run lint --if-present/);
  const code = y.split('\n').filter((l) => !l.startsWith('#')).join('\n').replace('contents: read', '');
  assert.ok(!/secrets\.|deploy|write/i.test(code), 'no secrets, no deploy, no write permission');
  assert.ok(/\$\{\{ github\.ref \}\}/.test(y), 'the concurrency group keeps its expression');
  assert.match(c.get('.claude/sdlc/connectors/CONNECTORS.md').toString(), /## CI workflows\n\n- `sdlc-ci-build` builds and tests spring-boot and react/);
  assert.match(build('claude', { ...config, integrations: { ...config.integrations, ci: [] } }).get('.claude/sdlc/connectors/CONNECTORS.md').toString(), /## CI workflows\n\nNone\./);
});

test('ci: one stack, other versions and folders, and a bad entry is refused', () => {
  const only = ciWorkflow({ name: 'api', stacks: ['spring-boot'], on: ['pull-request'], branch: 'develop', javaVersion: '21', backendDir: 'api' });
  assert.ok(!only.includes('react:') && !only.includes('push:') && only.includes("branches: ['develop']") && only.includes('working-directory: api') && only.includes("java-version: '21'"));
  const web = ciWorkflow({ name: 'web', stacks: ['react'], frontendDir: 'web', nodeVersion: '22' });
  assert.match(web, /cache-dependency-path: web\/package-lock\.json/);
  const bad = (c, re) => assert.match(validateIntegrations({ ci: [c] }).join('\n'), re);
  bad({ name: 'x', stacks: ['node'] }, /no CI template for "node"/);
  bad({ name: 'x', stacks: ['python'], pythonVersion: 3.12 }, /pythonVersion: a version in quotes/);
  bad({ name: 'x', stacks: ['python'], pythonDir: '../x' }, /pythonDir/);
  const py = ciWorkflow({ name: 'svc', stacks: ['python'], pythonVersion: '3.13', pythonDir: 'svc' });
  assert.ok(py.includes("python-version: '3.13'") && py.includes('working-directory: svc') && py.includes('svc/pyproject.toml') && py.includes('python -m pytest') && !py.includes('spring-boot:'));
  assert.ok(!/\|\| true/.test(py), 'a failing lint or test must fail the job');
  assert.match(py, /if python -m ruff --version[^\n]*; then python -m ruff check \./);
  bad({ name: 'x', stacks: [] }, /list the stacks/);
  bad({ name: 'x', stacks: ['react'], on: ['schedule'] }, /push or pull-request/);
  bad({ name: 'x', stacks: ['react'], branch: 'main; rm -rf /' }, /branch name/);
  bad({ name: 'x', stacks: ['react'], frontendDir: '../outside' }, /folder inside the project/);
  bad({ name: 'x', stacks: ['react'], javaVersion: 25 }, /in quotes/);
});

test('ci: connect.mjs writes it in a project, never over a hand-written workflow, and it also works for Copilot', () => {
  const dir = install(build('copilot', config));
  const f = readJ(dir, PF('.github/sdlc'));
  f.integrations.ci = [examples.ci[0]];
  writeFileSync(join(dir, PF('.github/sdlc')), JSON.stringify(f));
  assert.equal(connect(dir, '.github/sdlc').status, 0);
  assert.match(readFileSync(join(dir, '.github/workflows/sdlc-ci-build.yml'), 'utf8'), /gradlew build/);
  writeFileSync(join(dir, '.github/workflows/sdlc-ci-build.yml'), 'name: mine\n');
  const r = connect(dir, '.github/sdlc');
  assert.match(r.stdout, /kept\s+\.github\/workflows\/sdlc-ci-build\.yml/);
  assert.equal(readFileSync(join(dir, '.github/workflows/sdlc-ci-build.yml'), 'utf8'), 'name: mine\n');
});

test('ci: a stack the project did not choose gets no job', () => {
  const f = (stacks) => build('claude', { ...config, stacks }).get('.sdlc-agents/starter/.github/workflows/sdlc-ci-build.yml')?.toString();
  const py = f(['python']);
  assert.ok(py.includes('  python:') && !py.includes('spring-boot:') && !py.includes('  react:'));
  assert.equal(f([]), undefined, 'no stack, no build workflow');
});

test('grants: gitlab, azure-devops and google-drive tools follow the option, and nothing that merges, approves, shares or deletes is granted', () => {
  const tools = (cfg, role) => (build('claude', cfg).get(`.claude/agents/${role}.md`).toString().match(/^tools: (.*)$/m)[1]);
  const gl = { ...config, host: ['gitlab'], tracker: [], knowledge: [] };
  assert.match(tools(gl, 'reviewer'), /mcp__gitlab__get_merge_request/);
  assert.match(tools(gl, 'devops-engineer'), /mcp__gitlab__save_merge_request/);
  assert.ok(!/mcp__gitlab__save_merge_request\b/.test(tools(gl, 'reviewer')), 'only devops-engineer creates a merge request');
  assert.ok(!/mcp__github__/.test(tools(gl, 'reviewer')));
  const az = { ...config, host: ['azure'], tracker: [], knowledge: [] };
  assert.match(tools(az, 'reviewer'), /mcp__azure-devops__repo_pull_request_thread_write/);
  const gd = { ...config, host: [], tracker: [], knowledge: ['google-drive'] };
  assert.match(tools(gd, 'architect'), /mcp__google-drive__search_files/);
  assert.match(tools(gd, 'architect'), /mcp__google-drive__update_file/);
  const all = [gl, az, gd].flatMap((c) => ['reviewer', 'devops-engineer', 'architect', 'spec'].map((r) => tools(c, r))).join(' ');
  for (const bad of ['accept_merge_request', 'save_merge_request_review', 'apply_suggestion', 'add_commit', 'delete_pipeline', 'repo_pull_request_write', 'repo_file_write', 'pipelines_write', 'share_file', 'trash_file']) assert.ok(!all.includes(bad), `${bad} must not be granted`);
  const guide = build('claude', gl).get('.claude/sdlc/connectors/CONNECTORS.md').toString();
  assert.match(guide, /### Notes on each server\n\n- \*\*gitlab\*\*: Remote server at/);
});

test('suggested settings: allow lines follow the chosen stacks, and deny rules protect secrets and destructive git', () => {
  const sug = (stacks) => JSON.parse(build('claude', { ...config, stacks }).get(S + '.claude/settings.sdlc-suggested.json').toString());
  const py = sug(['python']).permissions;
  assert.ok(py.allow.includes('Bash(pytest:*)') && !py.allow.some((l) => l.includes('gradlew') || (l.includes('npm') && !l.includes('--version'))));
  const both = sug(['spring-boot', 'react']).permissions;
  assert.ok(both.allow.includes('Bash(./gradlew build:*)') && both.allow.includes('Bash(npm test:*)') && !both.allow.includes('Bash(pytest:*)'));
  assert.equal(new Set(both.allow).size, both.allow.length, 'no duplicate lines');
  for (const d of ['Read(./.env)', 'Bash(git push --force:*)', 'Bash(git reset --hard:*)']) assert.ok(py.deny.includes(d), d);
  assert.ok(!py.deny.some((d) => /\.env\.example/.test(d)), 'the example file stays readable');
  assert.ok(!py.allow.some((a) => py.deny.includes(a)), 'nothing is both allowed and denied');
});
