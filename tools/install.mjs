#!/usr/bin/env node
// Copies the compiled agents and skills into a project (or your user folder).
//   node tools/install.mjs <project-dir>          install into <project-dir>/.claude
//   node tools/install.mjs --user                 install into ~/.claude (all projects)
//   node tools/install.mjs <dir> --bundle quality only the roles in that bundle
// Re-run it any time to update. It overwrites agent files with the same name.
import { readFileSync, readdirSync, cpSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const fail = (m) => { console.error(`error: ${m}`); process.exit(1); };

const user = args.includes('--user');
const bi = args.indexOf('--bundle');
const bundle = bi >= 0 ? args[bi + 1] : null;
const positional = args.filter((a, i) => !a.startsWith('--') && (bi < 0 || i !== bi + 1));
if (!user && positional.length !== 1) fail('usage: install.mjs <project-dir> | --user  [--bundle <name>]');

const target = user ? join(homedir(), '.claude') : join(resolve(positional[0]), '.claude');
if (!user && !existsSync(resolve(positional[0]))) fail(`project folder not found: ${positional[0]}`);

let agents = readdirSync(join(root, '.claude', 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
if (bundle) {
  const bundles = JSON.parse(readFileSync(join(root, 'bundles.json'), 'utf8'));
  if (!bundles[bundle]) fail(`unknown bundle "${bundle}" (have: ${Object.keys(bundles).join(', ')})`);
  agents = agents.filter((a) => bundles[bundle].includes(a));
}

mkdirSync(join(target, 'agents'), { recursive: true });
for (const a of agents) cpSync(join(root, '.claude', 'agents', `${a}.md`), join(target, 'agents', `${a}.md`));

const skillsDir = join(root, '.claude', 'skills');
const skills = readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
for (const s of skills) cpSync(join(skillsDir, s), join(target, 'skills', s), { recursive: true });

console.log(`installed ${agents.length} agents and ${skills.length} skill(s) into ${target}`);
console.log('Start a new Claude Code session there and run /agents to confirm.');
