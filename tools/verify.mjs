#!/usr/bin/env node
// Drift detection: SHA-256 per compiled agent file, stored in agents.lock.json.
//   node tools/verify.mjs            check, exit 1 on drift
//   node tools/verify.mjs --update   refresh hashes after a compile
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lockPath = join(root, 'agents.lock.json');
const rel = (name) => `.claude/agents/${name}.md`;
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const roles = readdirSync(join(root, 'roles'), { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => d.name).sort();

if (process.argv.includes('--update')) {
  const files = {};
  const missing = roles.filter((n) => !existsSync(join(root, rel(n))));
  if (missing.length) {
    console.error(`cannot update, not compiled: ${missing.join(', ')}. Run npm run compile:all first.`);
    process.exit(1);
  }
  for (const n of roles) files[rel(n)] = sha(join(root, rel(n)));
  writeFileSync(lockPath, JSON.stringify({ version: 1, files }, null, 2) + '\n');
  console.log(`lockfile updated: ${roles.length} files`);
  process.exit(0);
}

if (!existsSync(lockPath)) {
  console.error('agents.lock.json not found. Run: node tools/verify.mjs --update');
  process.exit(1);
}
const lock = JSON.parse(readFileSync(lockPath, 'utf8')).files;
const problems = [];
for (const [file, hash] of Object.entries(lock)) {
  const p = join(root, file);
  if (!existsSync(p)) problems.push(`MISSING   ${file}`);
  else if (sha(p) !== hash) problems.push(`MODIFIED  ${file} (changed since last compile; recompile, do not hand-edit)`);
}
for (const n of roles) if (!(rel(n) in lock)) problems.push(`UNLOCKED  ${rel(n)} (role has no lock entry)`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`ok: ${Object.keys(lock).length} agent files match the lockfile`);
