#!/usr/bin/env node
// Builds one zip per target so a team can download only what it needs.
//   node tools/pack.mjs                 all targets
//   node tools/pack.mjs copilot         one target
// Per target it writes packages/<target>/ (the ready-to-use tree, committed) and
// dist/sdlc-agents-<target>-<version>.zip (not committed). Both come from the same files.
// Node 20, no dependencies. buildPackage() is pure over the repo files: same input, same bytes.
// The zip uses "stored" (no compression) with fixed timestamps so output never depends on the zlib version.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { listRoles, listTargets, loadTarget, loadAndCompile } from './compile.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// ---------- zip writer ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const DOS_TIME = 0;
const DOS_DATE = ((1980 - 1980) << 9) | (1 << 5) | 1; // 1980-01-01

// entries: Map<path, Buffer>. Paths must be relative, use "/", and are written in sorted order.
export function zip(entries) {
  const names = [...entries.keys()].sort();
  const local = [];
  const central = [];
  let offset = 0;
  for (const name of names) {
    if (name.startsWith('/') || name.includes('..') || name.includes('\\')) throw new Error(`bad zip path "${name}"`);
    const data = entries.get(name);
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4); // version needed
    lh.writeUInt16LE(0x0800, 6); // UTF-8 names
    lh.writeUInt16LE(0, 8); // stored
    lh.writeUInt16LE(DOS_TIME, 10);
    lh.writeUInt16LE(DOS_DATE, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(data.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    local.push(lh, nameBuf, data);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE((3 << 8) | 20, 4); // made by Unix
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(DOS_TIME, 12);
    ch.writeUInt16LE(DOS_DATE, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(data.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE((0o100644 << 16) >>> 0, 38); // -rw-r--r--
    ch.writeUInt32LE(offset, 42);
    central.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(names.length, 8);
  end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, centralBuf, end]);
}

// Reads a zip made by zip() back into Map<path, Buffer>, checking every CRC. Used by tests.
export function unzip(buf) {
  const eocd = buf.length - 22;
  if (buf.readUInt32LE(eocd) !== 0x06054b50) throw new Error('not a zip written by pack.mjs');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const crc = buf.readUInt32LE(p + 16);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
    const data = buf.subarray(start, start + size);
    if (crc32(data) !== crc) throw new Error(`crc mismatch for ${name}`);
    out.set(name, Buffer.from(data));
    p += 46 + nameLen;
  }
  return out;
}

// ---------- package assembly ----------
export function walk(dir, base = dir) {
  const out = [];
  for (const d of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const full = join(dir, d.name);
    if (d.isDirectory()) out.push(...walk(full, base));
    else if (d.name !== '.DS_Store') out.push([full.slice(base.length + 1).split('\\').join('/'), readFileSync(full)]);
  }
  return out;
}

export function buildPackage(root, targetName) {
  const target = loadTarget(root, targetName);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const files = new Map();

  for (const role of listRoles(root)) {
    const r = loadAndCompile(root, role, { target });
    files.set(posix.join(target.agentsDir, `${role}${target.agentExt}`), Buffer.from(r.content));
  }

  const skillsSrc = join(root, 'skills');
  if (existsSync(skillsSrc)) {
    for (const [rel, data] of walk(skillsSrc)) files.set(posix.join(target.skillsDir, rel), data);
  }

  // Framework files above are safe to overwrite on update. Starter files go under .sdlc-agents/starter/ and
  // are copied into a project only when missing, so a team's edits are never overwritten.
  const STARTER = '.sdlc-agents/starter';
  const addTree = (dir, prefix) => { if (existsSync(dir)) for (const [rel, data] of walk(dir)) files.set(posix.join(prefix, rel), data); };
  addTree(join(root, 'shared', 'starter'), STARTER);
  if (target.instructionsFile) {
    files.set(posix.join(STARTER, target.instructionsFile), readFileSync(join(root, 'shared', 'project-instructions.md')));
  }
  addTree(join(root, 'targets', targetName, 'starter'), STARTER); // target starter files win over shared ones

  const workflow = join(root, 'shared', 'WORKFLOW.md');
  if (existsSync(workflow)) files.set('.sdlc-agents/WORKFLOW.md', readFileSync(workflow));

  // Overlay mirrors the output layout. A file there adds to or replaces a framework file, so a target can
  // ship its own version of any skill.
  addTree(join(root, 'targets', targetName, 'overlay'), '');

  const installPath = join(root, 'targets', targetName, 'INSTALL.md');
  if (existsSync(installPath)) files.set('.sdlc-agents/INSTALL.md', readFileSync(installPath));

  const manifest = {
    framework: 'sdlc-agent-framework',
    version: pkg.version,
    target: targetName,
    starterDir: STARTER,
    files: Object.fromEntries([...files.keys()].sort().map((k) => [k, sha256(files.get(k))])),
  };
  files.set('.sdlc-agents/MANIFEST.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));

  const buf = zip(files);
  return { target: targetName, fileName: `sdlc-agents-${targetName}-${pkg.version}.zip`, files, zip: buf, sha256: sha256(buf) };
}

// Replace packages/<target>/ with the package files. Only ever deletes that one generated folder.
export function writeTree(root, pkg) {
  const dir = join(root, 'packages', pkg.target);
  rmSync(dir, { recursive: true, force: true });
  for (const [rel, data] of pkg.files) {
    const p = join(dir, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, data);
  }
  return dir;
}

// Returns a list of problems comparing packages/<target>/ with what a fresh build would produce.
export function checkTree(root, pkg) {
  const dir = join(root, 'packages', pkg.target);
  const problems = [];
  const onDisk = new Map(existsSync(dir) ? walk(dir) : []);
  for (const [rel, data] of pkg.files) {
    if (!onDisk.has(rel)) problems.push(`MISSING   packages/${pkg.target}/${rel}`);
    else if (!onDisk.get(rel).equals(data)) problems.push(`MODIFIED  packages/${pkg.target}/${rel} (run npm run pack, do not hand-edit)`);
  }
  for (const rel of onDisk.keys()) if (!pkg.files.has(rel)) problems.push(`EXTRA     packages/${pkg.target}/${rel}`);
  return problems;
}

export function main(argv, root = DEFAULT_ROOT) {
  const available = listTargets(root);
  const names = argv.length ? argv : available;
  for (const n of names) if (!available.includes(n)) throw new Error(`unknown target "${n}" (have: ${available.join(', ')})`);
  const out = join(root, 'dist');
  mkdirSync(out, { recursive: true });
  for (const n of names) {
    const p = buildPackage(root, n);
    writeFileSync(join(out, p.fileName), p.zip);
    writeTree(root, p);
    console.log(`packed packages/${n}/ and dist/${p.fileName}: ${p.files.size} files, sha256 ${p.sha256.slice(0, 12)}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
