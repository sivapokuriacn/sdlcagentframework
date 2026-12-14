#!/usr/bin/env node
// Behavior contracts for the framework: checks on what each built agent is allowed and told to do, run on the real
// contents of every package. They catch what a build test cannot: a reviewer that can edit files, an agent with Bash
// and no rule for it, a secret in a shipped file. They do not run a model, so they cost nothing and run in CI.
//   node tools/eval.mjs            run every contract on every package, exit 1 on a failure
//   node tools/eval.mjs --list     show the contracts
// Contracts live in evals/contracts.json. The same contracts ship to projects as <guideDir>/evals/run.mjs, which checks
// the agents a project installed. Live evals (a real model on a real task) are not built: see evals/README.md.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTarget, loadConfig, listRoles } from './compile.mjs';
import { buildPackage, unzip } from './pack.mjs';
import { parseAgent, evaluate } from './eval-core.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function runContracts(root = DEFAULT_ROOT, contracts = JSON.parse(readFileSync(join(root, 'evals', 'contracts.json'), 'utf8')).contracts) {
  const config = loadConfig(root);
  const roles = listRoles(root);
  const results = [];
  for (const targetName of config.tools) {
    const target = loadTarget(root, targetName);
    const files = unzip(buildPackage(root, targetName, config).zip);
    const agents = new Map(roles.map((r) => [r, parseAgent(files.get(`${target.agentsDir}/${r}${target.agentExt}`).toString('utf8'), target, r)]));
    const texts = new Map([...files].map(([k, v]) => [k, v.toString('utf8')]));
    texts.set('sdlc.config.json', readFileSync(join(root, 'sdlc.config.json'), 'utf8'));
    const instr = files.get(`.sdlc-agents/starter/${target.instructionsFile}`);
    for (const r of evaluate({ contracts, roles, agents, target, instructions: instr ? instr.toString('utf8') : null, files: texts })) results.push({ ...r, target: targetName });
  }
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(DEFAULT_ROOT, 'evals', 'contracts.json');
  if (!existsSync(file)) { console.error('evals/contracts.json not found'); process.exit(1); }
  const { contracts } = JSON.parse(readFileSync(file, 'utf8'));
  if (process.argv.includes('--list')) {
    for (const c of contracts) console.log(`${c.id}\n  ${c.why}`);
    process.exit(0);
  }
  const results = runContracts(DEFAULT_ROOT, contracts);
  const failed = results.filter((r) => !r.ok);
  for (const r of failed) console.error(`FAIL ${r.id} [${r.target}] ${r.agent}: ${r.problems.join('; ')}\n     why it matters: ${r.why}`);
  console.log(`${results.length - failed.length}/${results.length} checks passed across ${contracts.length} contracts`);
  process.exit(failed.length ? 1 : 0);
}
