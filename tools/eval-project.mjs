#!/usr/bin/env node
// Checks the agents installed in THIS project against the framework's behavior contracts: a reviewer that cannot edit
// files, a rule for every Bash tool, approval before a connector write, and no token in a connector or agent file.
// It reads files only and runs no model. Exit 1 if a contract fails, so it can run in CI.
//   node <guide-dir>/evals/run.mjs [--strict] [--extra <contracts.json>]
//   --strict   treat warnings (for example a project instructions file that lacks a rule) as failures
//   --extra    also check your own contracts, in the same format
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAgent, evaluate, KNOWN_CHECKS } from './lib/eval-core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(here, 'eval.config.json'), 'utf8'));
const args = process.argv.slice(2);
const strict = args.includes('--strict');
// The project root is above <guideDir>/evals, wherever the script is run from.
const root = resolve(here, ...Array(cfg.guideDir.split('/').length + 1).fill('..'));
const fail = (m) => { console.error(m); process.exit(2); };

let contracts = JSON.parse(readFileSync(join(here, 'contracts.json'), 'utf8')).contracts;
const xi = args.indexOf('--extra');
if (xi >= 0) {
  if (!args[xi + 1] || !existsSync(args[xi + 1])) fail('--extra needs the path of a contracts file');
  contracts = contracts.concat(JSON.parse(readFileSync(args[xi + 1], 'utf8')).contracts ?? []);
}
for (const c of contracts) if (!KNOWN_CHECKS.includes(c.check)) fail(`contract ${c.id}: unknown check "${c.check}"`);

const agents = new Map();
for (const role of cfg.roles) {
  const p = join(root, cfg.agentsDir, `${role}${cfg.agentExt}`);
  if (existsSync(p)) agents.set(role, parseAgent(readFileSync(p, 'utf8'), cfg.target, role));
}
if (agents.size === 0) fail(`No agents found in ${cfg.agentsDir}. Install the package first.`);

// Files that must not hold a token: the agents, the guide folder, the connector config and the settings.
const files = new Map();
const add = (p) => {
  if (!existsSync(p)) return;
  if (statSync(p).isDirectory()) { for (const f of readdirSync(p)) add(join(p, f)); return; }
  if (statSync(p).size < 2_000_000) files.set(relative(root, p), readFileSync(p, 'utf8'));
};
for (const p of cfg.scan) add(join(root, p));

const ip = join(root, cfg.instructionsFile);
const instructions = existsSync(ip) ? readFileSync(ip, 'utf8') : null;
const results = evaluate({ contracts, roles: cfg.roles, agents, target: cfg.target, instructions, files, skipMissing: true, level: 'project' });

const bad = results.filter((r) => !r.ok);
const errors = bad.filter((r) => r.level === 'error' || strict);
const warnings = bad.filter((r) => !errors.includes(r));
for (const r of errors) console.error(`FAIL ${r.id} ${r.agent}: ${r.problems.join('; ')}\n     why it matters: ${r.why}`);
for (const r of warnings) console.log(`WARN ${r.id} ${r.agent}: ${r.problems.join('; ')}`);
console.log(`${results.length - bad.length}/${results.length} checks passed for ${agents.size} agents (${errors.length} failed, ${warnings.length} warnings)`);
process.exit(errors.length ? 1 : 0);
