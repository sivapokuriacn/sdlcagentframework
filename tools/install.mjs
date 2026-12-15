#!/usr/bin/env node
// Installs a built package (packages/<target>/) into a project. Same result as unzipping the zip,
// but with the starter files copied only when missing, so a team's edits are never overwritten.
//   node tools/install.mjs <project-dir> [--target claude|copilot] [--bundle <name>]
//   node tools/install.mjs --user                  Claude agents, commands and skills into ~/.claude (all projects)
// Run `npm run pack` first if packages/ is out of date. Node 20, no dependencies.
import { readFileSync, readdirSync, copyFileSync, mkdirSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { walk } from './fsutil.mjs';
import { loadTarget, listTargets } from './compile.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const fail = (m) => { console.error(`error: ${m}`); process.exit(1); };
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };

const user = args.includes('--user');
const targetName = opt('--target') ?? 'claude';
const bundle = opt('--bundle');
const positional = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--target' && args[i - 1] !== '--bundle');
if (!user && positional.length !== 1) fail('usage: install.mjs <project-dir> [--target claude|copilot] [--bundle <name>] | --user');
if (user && targetName !== 'claude') fail('--user is only for the claude target');
if (!listTargets(root).includes(targetName)) fail(`unknown target "${targetName}" (have: ${listTargets(root).join(', ')})`);

const target = loadTarget(root, targetName);
const pkgDir = join(root, 'packages', targetName);
if (!existsSync(pkgDir)) fail(`packages/${targetName}/ not found. Run: npm run pack`);

let allow = null;
if (bundle) {
  const bundles = JSON.parse(readFileSync(join(root, 'bundles.json'), 'utf8'));
  if (!bundles[bundle]) fail(`unknown bundle "${bundle}" (have: ${Object.keys(bundles).join(', ')})`);
  allow = new Set(bundles[bundle].map((r) => `${r}${target.agentExt}`));
}

const STARTER = '.sdlc-agents/starter/';
const dest = user ? join(homedir(), '.claude') : resolve(positional[0]);
if (!user && !existsSync(dest)) fail(`project folder not found: ${positional[0]}`);

let framework = 0, starterNew = 0, starterKept = 0;
let instructionsKept = false;
const mergeNotes = []; // starter files that already existed and differ from the new one: the team merges them by hand
const put = (from, to, overwrite) => {
  if (!overwrite && existsSync(to)) return false;
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  return true;
};
for (const [rel] of walk(pkgDir)) {
  const from = join(pkgDir, rel);
  if (user) {
    // ~/.claude gets agents, commands, skills and the sdlc guides only
    const m = /^\.claude\/((?:agents|commands|skills|sdlc)\/.+)$/.exec(rel);
    if (!m || (allow && m[1].startsWith('agents/') && !allow.has(m[1].slice(7)))) continue;
    put(from, join(dest, m[1]), !/^sdlc\/connectors\/sdlc\.connectors\.json$/.test(m[1])); framework++;
    continue;
  }
  if (allow && rel.startsWith(`${target.agentsDir}/`) && !allow.has(rel.slice(target.agentsDir.length + 1))) continue;
  if (rel.startsWith(STARTER)) {
    put(from, join(dest, rel), true); // the pristine starter copy is always refreshed
    if (put(from, join(dest, rel.slice(STARTER.length)), false)) starterNew++;
    else {
      starterKept++;
      if (rel === STARTER + target.instructionsFile) instructionsKept = true;
      else if (/^\.sdlc-agents\/starter\/(\.claude\/settings\.json|\.mcp\.json|\.vscode\/mcp\.json)$/.test(rel) && !readFileSync(from).equals(readFileSync(join(dest, rel.slice(STARTER.length))))) mergeNotes.push(rel.slice(STARTER.length));
    }
  } else {
    // the team's connector file sits among the framework files, so an existing copy is kept
    if (rel === `${target.guideDir}/connectors/sdlc.connectors.json` && existsSync(join(dest, rel))) { starterKept++; continue; }
    put(from, join(dest, rel), true); framework++;
  }
}
// Remember a bundle so update.mjs installs the same set of agents next time. A plain install clears it.
if (!user) {
  const rec = join(dest, '.sdlc-agents', 'install.json');
  if (bundle) { mkdirSync(dirname(rec), { recursive: true }); writeFileSync(rec, JSON.stringify({ bundle }, null, 2) + '\n'); }
  else if (existsSync(rec)) rmSync(rec);
}
console.log(`installed ${framework} framework files${user ? '' : `, ${starterNew} new starter files (${starterKept} already existed and were kept)`} into ${dest}`);
if (instructionsKept) {
  // Stay quiet once the project file already has the docs/reference section.
  const mine = readFileSync(join(dest, target.instructionsFile), 'utf8');
  if (!mine.includes('docs/reference/')) {
    console.log(`You already have a ${target.instructionsFile}. Please copy the docs/reference section from .sdlc-agents/starter/${target.instructionsFile} into it.`);
  }
}
for (const f of mergeNotes) console.log(`You already have ${f}, so it was kept. Please merge the entries from .sdlc-agents/starter/${f} into it (hooks, MCP servers).`);
console.log(user ? 'Start a new Claude Code session and run /sdlc-agents.' : `Next: fill in the TODOs in the project instructions file, then read ${target.guideDir}/WORKFLOW.md.`);
