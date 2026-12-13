// Small file helpers shared by the packer, the kinds and the installer. Node 20, no dependencies.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Every file under dir as [relative/path, Buffer], sorted by name, "/" separators, no .DS_Store.
export function walk(dir, base = dir) {
  const out = [];
  for (const d of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const full = join(dir, d.name);
    if (d.isDirectory()) out.push(...walk(full, base));
    else if (d.name !== '.DS_Store') out.push([full.slice(base.length + 1).split('\\').join('/'), readFileSync(full)]);
  }
  return out;
}
