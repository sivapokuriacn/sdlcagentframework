#!/usr/bin/env node
// Drift detection, stored in agents.lock.json:
//   packages  SHA-256 of each target zip, plus checks that packages/<target>/ and dist/<zip> match a fresh build
//   node tools/verify.mjs            check, exit 1 on drift
//   node tools/verify.mjs --update   refresh hashes after a compile
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listTargets, loadConfig } from './compile.mjs';
import { buildPackage, checkTree } from './pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lockPath = join(root, 'agents.lock.json');
const config = loadConfig(root);
const enabled = config.tools;

if (process.argv.includes('--update')) {
  const packages = {};
  for (const t of enabled) packages[t] = buildPackage(root, t, config).sha256;
  writeFileSync(lockPath, JSON.stringify({ version: 2, packages }, null, 2) + '\n');
  console.log(`lockfile updated: ${Object.keys(packages).length} packages`);
  process.exit(0);
}

if (!existsSync(lockPath)) {
  console.error('agents.lock.json not found. Run: node tools/verify.mjs --update');
  process.exit(1);
}
const lockFile = JSON.parse(readFileSync(lockPath, 'utf8'));
const packages = lockFile.packages ?? {};
const problems = [];
for (const t of enabled) {
  if (!(t in packages)) problems.push(`UNLOCKED  package "${t}" (run node tools/verify.mjs --update)`);
  else {
    const pkg = buildPackage(root, t, config);
    problems.push(...checkTree(root, pkg));
    const zipPath = join(root, 'dist', pkg.fileName);
    if (!existsSync(zipPath)) problems.push(`MISSING   dist/${pkg.fileName} (run npm run pack)`);
    else if (!readFileSync(zipPath).equals(pkg.zip)) problems.push(`MODIFIED  dist/${pkg.fileName} is stale (run npm run pack)`);
    if (pkg.sha256 !== packages[t]) problems.push(`CHANGED   package "${t}" differs from the lockfile (agents, skills, docs/reference or overlay changed; run compile:all, pack and verify --update)`);
  }
}
for (const t of Object.keys(packages)) if (!enabled.includes(t)) problems.push(`STALE     package "${t}" is locked but not in sdlc.config.json tools (run node tools/verify.mjs --update)`);
for (const t of listTargets(root)) if (!enabled.includes(t) && existsSync(join(root, 'packages', t))) problems.push(`STALE     packages/${t} exists but "${t}" is not in sdlc.config.json tools (delete the folder)`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`ok: ${Object.keys(packages).length} packages match the lockfile`);
