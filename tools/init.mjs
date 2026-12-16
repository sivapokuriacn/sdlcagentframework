#!/usr/bin/env node
// Guided setup for a project: checks Node and Git, asks which tool, tracker, knowledge source and host you use,
// installs the package, writes the connector options, applies them with connect.mjs and runs the agent checks.
//   node tools/init.mjs                       asks every question
//   node tools/init.mjs --project ~/work/app --tool claude --tracker jira --knowledge confluence --host github --yes
// Flags skip a question. --dry-run prints the plan and writes nothing. Node 20, no dependencies.
// It never stores a token: it records URLs and the NAME of each token's environment variable.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { loadCatalog, listTargets, loadTarget } from './compile.mjs';
import { optionConnectors } from './integrations.mjs';
import { applyPermissions } from './permissions.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const AXES = ['tracker', 'knowledge', 'host'];

// ---------- pure helpers (tested) ----------

// Turns "1,3", "jira, github" or "none" into option names. Throws on anything not in the list.
export function parseChoice(input, allowed) {
  const t = String(input ?? '').trim();
  if (!t || /^(none|no|-)$/i.test(t)) return [];
  const out = [];
  for (const part of t.split(',').map((x) => x.trim()).filter(Boolean)) {
    const name = /^\d+$/.test(part) ? allowed[Number(part) - 1] : allowed.find((a) => a === part.toLowerCase());
    if (!name) throw new Error(`"${part}" is not one of: ${allowed.map((a, i) => `${i + 1}) ${a}`).join(', ')}`);
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

// The servers the chosen options need, each with the values to offer for it.
export function serversFor(catalog, options) {
  const defaults = catalog.serverDefaults ?? {};
  return optionConnectors(catalog.connectors, options).map((c) => ({
    name: c.server, label: c.labels.join(' + '),
    url: defaults[c.server]?.url ?? null, urlHint: defaults[c.server]?.urlHint ?? null,
    tokenEnv: defaults[c.server]?.tokenEnv ?? `${c.server.toUpperCase().replace(/-/g, '_')}_TOKEN`,
  }));
}

// Puts the answers into a project's sdlc.connectors.json. Other entries are kept. A server with no url is skipped.
export function applyAnswers(doc, { options, servers }) {
  const next = { ...doc, options: { ...(doc.options ?? {}), ...Object.fromEntries(AXES.map((a) => [a, options[a] ?? []])) } };
  next.integrations = { ...(doc.integrations ?? {}) };
  const list = [...(next.integrations.mcp ?? [])];
  const skipped = [];
  for (const s of servers) {
    if (!s.url) { skipped.push(s.name); continue; }
    const entry = { name: s.name, url: s.url, tokenEnv: s.tokenEnv };
    const i = list.findIndex((x) => x.name === s.name);
    if (i >= 0) list[i] = { ...list[i], ...entry }; else list.push(entry);
  }
  next.integrations.mcp = list;
  return { doc: next, skipped };
}

// Install commands for a missing tool, per system. They are shown, and run only after a yes.
export function installHint(tool, platform = process.platform) {
  const cmds = {
    git: { darwin: 'brew install git', win32: 'winget install --id Git.Git -e', linux: 'sudo apt-get install -y git' },
    node: { darwin: 'brew install node', win32: 'winget install --id OpenJS.NodeJS.LTS -e', linux: null },
  };
  const c = cmds[tool]?.[platform] ?? null;
  const page = tool === 'git' ? 'https://git-scm.com/downloads' : 'https://nodejs.org/en/download';
  return { command: c, page };
}

// ---------- questions ----------

function makeAsk() {
  if (process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ask = (q) => new Promise((res) => rl.question(q, res));
    ask.close = () => rl.close();
    return ask;
  }
  let lines = null; // piped answers, one per line, read only when the first question is asked
  const ask = async (q) => {
    if (!lines) { try { lines = readFileSync(0, 'utf8').split(/\r?\n/); } catch { lines = []; } }
    process.stdout.write(q);
    const a = lines.shift() ?? '';
    process.stdout.write(`${a}\n`);
    return a;
  };
  ask.close = () => {};
  return ask;
}

const flag = (args, name) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : null; };

async function main() {
  const args = process.argv.slice(2);
  const yes = args.includes('--yes');
  const dry = args.includes('--dry-run');
  const narrow = args.includes('--narrow-permissions');
  const ask = makeAsk();
  const say = (m = '') => console.log(m);
  const confirm = async (q, def = true) => {
    if (yes) return def;
    const a = (await ask(`${q} [${def ? 'Y/n' : 'y/N'}] `)).trim().toLowerCase();
    return a ? a.startsWith('y') : def;
  };
  const fail = (m) => { console.error(`error: ${m}`); process.exit(1); };

  say('SDLC agent framework: guided setup\n');
  say('1. Checking your computer');
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 20) fail(`Node ${process.versions.node} is too old. Install Node 20 or newer (${installHint('node').command ?? installHint('node').page}), then run this again.`);
  say(`   ok   Node ${process.versions.node}`);
  const git = spawnSync('git', ['--version'], { encoding: 'utf8' });
  if (git.status === 0) say(`   ok   ${git.stdout.trim()}`);
  else {
    const h = installHint('git');
    say(`   MISSING   Git (needed to clone updates and commit your project)`);
    if (h.command && !dry && (args.includes('--install-missing') || (!yes && await confirm(`   Install Git now with "${h.command}"?`, false)))) {
      const [cmd, ...rest] = h.command.split(' ');
      const r = spawnSync(cmd, rest, { stdio: 'inherit', shell: process.platform === 'win32' });
      say(r.status === 0 ? '   Git installed. Open a new terminal if "git" is still not found.' : '   The install did not finish. Install Git yourself, then continue.');
    } else say(`   To install: ${h.command ?? 'see'} ${h.command ? '' : h.page}`.trimEnd() + `   (${h.page})`);
  }

  const catalog = loadCatalog(root);
  say('\n2. Your project');
  let project = flag(args, '--project') ?? (await ask('   Project folder (the repository that will use the agents): ')).trim();
  if (!project) fail('a project folder is required (--project <folder>)');
  project = resolve(project.replace(/^~(?=$|\/)/, process.env.HOME ?? '~'));
  if (!existsSync(project)) {
    if (dry) say(`   (the folder ${project} does not exist; it would be created)`);
    else if (await confirm(`   ${project} does not exist. Create it?`)) mkdirSync(project, { recursive: true });
    else fail('project folder not found');
  }
  const targets = listTargets(root);
  let tool = flag(args, '--tool');
  if (!tool) {
    const hint = existsSync(join(project, '.claude')) ? 'claude' : existsSync(join(project, '.github', 'agents')) ? 'copilot' : 'claude';
    tool = (await ask(`   Tool: ${targets.map((t, i) => `${i + 1}) ${t}`).join('  ')} [${hint}]: `)).trim() || hint;
    if (/^\d+$/.test(tool)) tool = targets[Number(tool) - 1] ?? tool;
  }
  if (!targets.includes(tool)) fail(`unknown tool "${tool}" (have: ${targets.join(', ')})`);

  say('\n3. Which tools does your team use? Pick by number or name, comma separated, blank for none.');
  const options = {};
  for (const axis of AXES) {
    const allowed = catalog.options[axis];
    const given = flag(args, `--${axis}`);
    for (;;) {
      const raw = given ?? (await ask(`   ${axis}: ${allowed.map((a, i) => `${i + 1}) ${a}`).join('  ')}: `));
      try { options[axis] = parseChoice(raw, allowed); break; } catch (e) { if (given !== null) fail(`--${axis}: ${e.message}`); say(`   ${e.message}`); }
    }
  }

  const servers = serversFor(catalog, options);
  if (servers.length) say('\n4. Connections (only a URL and the NAME of a token variable are stored, never a token). Press Enter to accept a suggestion.');
  for (const s of servers) {
    const given = flag(args, `--url-${s.name}`);
    if (given !== null) { s.url = given; continue; }
    if (yes) continue; // --yes takes the suggestion, or leaves the URL for later
    if (s.url) {
      const a = (await ask(`   ${s.label}: URL [${s.url}]: `)).trim();
      if (a) s.url = a;
    } else {
      const a = (await ask(`   ${s.label}: URL (${s.urlHint ?? 'server URL'}), blank to add it later: `)).trim();
      s.url = a || null;
    }
  }

  const target = loadTarget(root, tool);
  const guide = target.guideDir;
  say('\nPlan');
  say(`   project   ${project}`);
  say(`   tool      ${tool}  (guide folder ${guide})`);
  for (const a of AXES) say(`   ${a.padEnd(9)} ${options[a].join(', ') || 'none'}`);
  for (const s of servers) say(`   connect   ${s.name} -> ${s.url ?? 'URL not set, add it later'}  (token variable ${s.tokenEnv})`);
  if (dry) { say('\nDry run: nothing was installed or written.'); ask.close(); return; }
  if (!(await confirm('\nInstall and apply this?'))) { say('Stopped. Nothing was written.'); ask.close(); return; }

  say('\n5. Installing the agents');
  const inst = spawnSync(process.execPath, [join(root, 'tools', 'install.mjs'), project, '--target', tool], { stdio: 'inherit' });
  if (inst.status !== 0) fail('the install failed (see above)');

  const file = join(project, guide, 'connectors', 'sdlc.connectors.json');
  const { doc, skipped } = applyAnswers(JSON.parse(readFileSync(file, 'utf8')), { options, servers });
  writeFileSync(file, JSON.stringify(doc, null, 2) + '\n');
  say(`   saved your choices in ${join(guide, 'connectors', 'sdlc.connectors.json')}`);
  if (skipped.length) say(`   no URL yet for: ${skipped.join(', ')}. Add them under "integrations.mcp" in that file and run connect.mjs again.`);

  const connect = join(project, guide, 'connectors', 'connect.mjs');
  say('\n6. Applying the connectors (preview first)');
  spawnSync(process.execPath, [connect, '--dry-run'], { stdio: 'inherit' });
  if (await confirm('\nWrite these files?')) spawnSync(process.execPath, [connect], { stdio: 'inherit' });
  else say('   Skipped. Run later: node ' + join(guide, 'connectors', 'connect.mjs'));

  if (tool === 'claude' && !args.includes('--no-permissions')) {
    say('\n7. Permissions (so Claude stops asking before routine commands and file edits)');
    const peek = applyPermissions(project, { dry: true, narrow });
    if (peek.skipped) say(`   ${peek.skipped}`);
    else if (!peek.changed) say('   already applied');
    else if (await confirm(`   Allow ${peek.added.allow.includes('Bash') ? 'every Bash command' : `${peek.added.allow.length} named commands`} (git push, merges, publishing, curl and sudo still ask), add ${peek.added.deny.length} protections and "accept edits" mode to .claude/settings.json?`)) {
      applyPermissions(project, { narrow });
      say('   added to .claude/settings.json (commit it so the team shares it)');
    } else say('   Skipped. Run update.sh later to apply them.');
  }

  say('\n8. Checking the agents');
  spawnSync(process.execPath, [join(project, guide, 'evals', 'run.mjs')], { stdio: 'inherit' });

  const instr = target.instructionsFile;
  say('\nDone. What is left for you:');
  say(`   1. Set each token variable marked NOT SET above, on your machine only (for example: export ${servers[0]?.tokenEnv ?? 'ATLASSIAN_TOKEN'}=<your-token>).`);
  say(`   2. Open ${instr} in the project and replace each TODO (find them with: grep -n TODO ${instr}).`);
  say('   3. Open the project in your tool and run /sdlc-agents. Then start work, for example:');
  say('      /sdlc-feature order-history Let customers see their past orders online and in store');
  say('   4. Commit the shared files. Never commit a token.');
  ask.close();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(`error: ${e.message}`); process.exit(1); });
