// Applies the suggested permissions to a project's .claude/settings.json, so Claude Code stops asking before routine
// commands and file edits. Pure merge: existing lines are kept, new lines are added once, and the project's own
// defaultMode is never changed. Node 20, no dependencies. Used by update.mjs and init.mjs.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

const uniq = (a) => [...new Set(a)];

// Returns the merged settings and what was added. `suggested` is the parsed settings.sdlc-suggested.json.
// With narrow set, the whole-Bash allow line and the ask list are left out, so only the named commands are allowed.
export function mergePermissions(settings, suggested, { narrow = false } = {}) {
  const next = { ...(settings ?? {}) };
  const have = { ...(next.permissions ?? {}) };
  const sug = suggested?.permissions ?? {};
  const added = { allow: [], ask: [], deny: [], defaultMode: null };
  for (const k of ['allow', 'ask', 'deny']) {
    const cur = have[k] ?? [];
    const list = (sug[k] ?? []).filter((l) => !(narrow && (k === 'ask' || (k === 'allow' && l === 'Bash'))));
    added[k] = list.filter((l, i, arr) => !cur.includes(l) && arr.indexOf(l) === i);
    if (cur.length || added[k].length) have[k] = uniq([...cur, ...added[k]]);
  }
  if (sug.defaultMode && !have.defaultMode) { have.defaultMode = sug.defaultMode; added.defaultMode = sug.defaultMode; }
  next.permissions = have;
  return { settings: next, added };
}

// Reads the pristine suggestion the installer keeps under .sdlc-agents/starter and merges it into .claude/settings.json.
// With dry set, nothing is written. Returns { added, file } or { skipped: reason }.
export function applyPermissions(project, { dry = false, narrow = false } = {}) {
  const src = join(project, '.sdlc-agents', 'starter', '.claude', 'settings.sdlc-suggested.json');
  if (!existsSync(src)) return { skipped: 'no suggested permissions in this install' };
  const file = join(project, '.claude', 'settings.json');
  let current = {};
  if (existsSync(file)) {
    try { current = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return { skipped: `${file} is not valid JSON (${e.message}); fix it, then run this again` }; }
  }
  const { settings, added } = mergePermissions(current, JSON.parse(readFileSync(src, 'utf8')), { narrow });
  const n = added.allow.length + added.ask.length + added.deny.length + (added.defaultMode ? 1 : 0);
  if (n && !dry) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(settings, null, 2) + '\n'); }
  return { added, file, changed: n > 0 };
}
