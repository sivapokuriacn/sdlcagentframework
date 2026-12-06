#!/usr/bin/env node
// Compiles roles/<name>/{role,memories}.json into .claude/agents/<name>.md
// Node 20, no dependencies. compileRole() is pure: same input, same bytes.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_MIN_IMPORTANCE = 7;

// ---------- minimal JSON Schema (draft-07 subset) validator ----------
const typeOk = (t, v) => ({
  string: typeof v === 'string',
  integer: Number.isInteger(v),
  number: typeof v === 'number',
  boolean: typeof v === 'boolean',
  array: Array.isArray(v),
  object: v !== null && typeof v === 'object' && !Array.isArray(v),
})[t];

export function validateSchema(schema, value, path = '$') {
  const errs = [];
  const err = (m) => errs.push(`${path}: ${m}`);
  if (schema.anyOf) {
    if (!schema.anyOf.some((s) => validateSchema(s, value, path).length === 0)) {
      err(`${JSON.stringify(value)} does not match any allowed form`);
    }
    return errs;
  }
  if (schema.type && !typeOk(schema.type, value)) { err(`expected ${schema.type}`); return errs; }
  if (schema.enum && !schema.enum.includes(value)) err(`must be one of ${schema.enum.join(', ')} (got ${JSON.stringify(value)})`);
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) err(`shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) err(`longer than ${schema.maxLength} (is ${value.length})`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) err(`${JSON.stringify(value)} does not match ${schema.pattern}`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) err(`below minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) err(`above maximum ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) err(`needs at least ${schema.minItems} items`);
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) err('items must be unique');
    if (schema.items) value.forEach((v, i) => errs.push(...validateSchema(schema.items, v, `${path}[${i}]`)));
  }
  if (typeOk('object', value)) {
    for (const k of schema.required ?? []) if (!(k in value)) err(`missing required "${k}"`);
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (props[k]) errs.push(...validateSchema(props[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) err(`unknown property "${k}"`);
    }
  }
  return errs;
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const schemas = (root) => ({
  role: readJson(join(root, 'schema', 'role.schema.json')),
  memory: readJson(join(root, 'schema', 'memory.schema.json')),
});

export function validateRole(role, schema) {
  const errs = [];
  if (Array.isArray(role?.tools)) {
    for (const t of role.tools) {
      if (typeof t === 'string' && /[*?]/.test(t)) errs.push(`$.tools: wildcard "${t}" is not allowed; list tools explicitly`);
    }
  }
  if (errs.length === 0) errs.push(...validateSchema(schema, role));
  return errs;
}

export function validateMemories(file, schema) {
  const errs = validateSchema(schema, file);
  if (errs.length) return errs;
  const seen = new Set();
  for (const m of file.memories) {
    if (seen.has(m.title)) errs.push(`duplicate title "${m.title}"`);
    seen.add(m.title);
  }
  const has = (t) => file.memories.some((m) => m.type === t);
  if (!has('personality')) errs.push('role needs at least one personality');
  if (!has('anti-trait')) errs.push('role needs at least one anti-trait');
  if (!has('procedure')) errs.push('role needs at least one procedure');
  return errs;
}

// ---------- pure compile ----------
const imp = (m) => m.importance ?? 8;
const byImportanceThenTitle = (a, b) => imp(b) - imp(a) || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
const oneLine = (s) => s.trim().replace(/\s*\n\s*/g, ' ');
const bullet = (m) => `- **${m.title}**${m.phase ? ` [${m.phase}]` : ''}: ${oneLine(m.content)}`;

export function compileRole(role, memoriesFile, { minImportance = DEFAULT_MIN_IMPORTANCE } = {}) {
  const all = memoriesFile.memories;
  const admitted = all.filter(
    (m) => m.type === 'anti-trait' || (m.tags ?? []).includes('always-include') || imp(m) >= minImportance,
  );
  for (const m of all) {
    if (m.type === 'anti-trait' && !admitted.includes(m)) {
      throw new Error(`anti-trait "${m.title}" would be dropped; aborting`);
    }
  }
  const section = (heading, type) => {
    const items = admitted.filter((m) => m.type === type).sort(byImportanceThenTitle);
    return items.length ? [`## ${heading}`, '', ...items.map(bullet), ''] : [];
  };
  const lines = [
    '---',
    `name: ${role.name}`,
    `description: ${JSON.stringify(role.description)}`,
    `tools: ${role.tools.join(', ')}`,
    ...(role.model ? [`model: ${role.model}`] : []),
    '---',
    `<!-- Compiled by tools/compile.mjs from roles/${role.name}. DO NOT EDIT. | v${role.version} | entries ${admitted.length}/${all.length} | tokenBudget ${role.tokenBudget} -->`,
    '',
    ...section('Personality', 'personality'),
    ...section('Behavioral Constraints', 'anti-trait'),
    ...section('Skills', 'skill'),
    ...section('Procedures', 'procedure'),
  ];
  while (lines[lines.length - 1] === '') lines.pop();
  const content = lines.join('\n') + '\n';
  const nonBlank = lines.filter((l) => l.trim() !== '').length;
  const warnings = nonBlank > role.tokenBudget
    ? [`${role.name}: ${nonBlank} non-blank lines exceeds tokenBudget ${role.tokenBudget} (advisory)`]
    : [];
  return { content, emitted: admitted.length, total: all.length, nonBlank, warnings };
}

// ---------- I/O layer ----------
export function listRoles(root) {
  return readdirSync(join(root, 'roles'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, 'roles', d.name, 'role.json')))
    .map((d) => d.name).sort();
}

export function loadAndCompile(root, name, opts) {
  const s = schemas(root);
  const dir = join(root, 'roles', name);
  if (!existsSync(dir)) throw new Error(`unknown role "${name}"`);
  const role = readJson(join(dir, 'role.json'));
  const memories = readJson(join(dir, 'memories.json'));
  const errs = [
    ...validateRole(role, s.role).map((e) => `role.json ${e}`),
    ...(role.name !== name ? [`role.json: name "${role.name}" does not match folder "${name}"`] : []),
    ...validateMemories(memories, s.memory).map((e) => `memories.json ${e}`),
    ...(role.requires ?? [])
      .filter((r) => !existsSync(join(root, '.claude', 'skills', r, 'SKILL.md')))
      .map((r) => `role.json: required skill "${r}" not found in .claude/skills/`),
  ];
  if (errs.length) throw new Error(`${name}: invalid\n  ` + errs.join('\n  '));
  return compileRole(role, memories, opts);
}

export function parseArgs(argv) {
  const o = { names: [], all: false, bundle: null, stdout: false, minImportance: DEFAULT_MIN_IMPORTANCE };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') o.all = true;
    else if (a === '--stdout') o.stdout = true;
    else if (a === '--bundle') o.bundle = argv[++i];
    else if (a === '--min-importance') o.minImportance = Number(argv[++i]);
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else o.names.push(a);
  }
  if (!Number.isInteger(o.minImportance) || o.minImportance < 1 || o.minImportance > 10) {
    throw new Error('--min-importance must be an integer from 1 to 10');
  }
  return o;
}

export function main(argv, root = DEFAULT_ROOT) {
  const o = parseArgs(argv);
  const available = listRoles(root);
  const selected = new Set(o.names);
  if (o.all) available.forEach((n) => selected.add(n));
  if (o.bundle !== null) {
    const bundles = readJson(join(root, 'bundles.json'));
    if (!bundles[o.bundle]) throw new Error(`unknown bundle "${o.bundle}" (have: ${Object.keys(bundles).join(', ')})`);
    bundles[o.bundle].forEach((n) => selected.add(n));
  }
  if (selected.size === 0) throw new Error('nothing to compile. Usage: compile.mjs [names...] [--all] [--bundle <name>] [--min-importance N] [--stdout]');
  const names = [...selected].sort();
  for (const n of names) if (!available.includes(n)) throw new Error(`unknown role "${n}"`);
  const out = join(root, '.claude', 'agents');
  if (!o.stdout) mkdirSync(out, { recursive: true });
  for (const n of names) {
    const r = loadAndCompile(root, n, { minImportance: o.minImportance });
    r.warnings.forEach((w) => console.error(`warning: ${w}`));
    if (o.stdout) process.stdout.write(r.content);
    else {
      writeFileSync(join(out, `${n}.md`), r.content);
      console.error(`compiled ${n}: ${r.emitted}/${r.total} entries, ${r.nonBlank} lines`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
