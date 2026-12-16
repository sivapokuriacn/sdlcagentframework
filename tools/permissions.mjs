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

// Adds the safety hooks from the installer's pristine settings.json that the project's own settings.json lacks.
// The installer keeps an existing settings.json untouched, so hooks added in later framework versions would
// otherwise never be wired. Matches by command; the project's own hooks are never changed or removed.
export function mergeHooks(settings, starter) {
  const next = { ...(settings ?? {}) };
  const hooks = { ...(next.hooks ?? {}) };
  const added = [];
  const cmds = (groups) => (groups ?? []).flatMap((g) => (g.hooks ?? []).map((h) => h.command));
  for (const [event, groups] of Object.entries(starter?.hooks ?? {})) {
    const have = cmds(hooks[event]);
    for (const g of groups) {
      const fresh = (g.hooks ?? []).filter((h) => h.command && !have.includes(h.command));
      if (!fresh.length) continue;
      hooks[event] = [...(hooks[event] ?? []), { ...g, hooks: fresh }];
      added.push(...fresh.map((h) => h.command));
    }
  }
  if (added.length) next.hooks = hooks;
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
  const merged = mergePermissions(current, JSON.parse(readFileSync(src, 'utf8')), { narrow });
  const { added } = merged;
  let settings = merged.settings;
  let hooks = [];
  const starter = join(project, '.sdlc-agents', 'starter', '.claude', 'settings.json');
  if (existsSync(starter)) {
    try { ({ settings, added: hooks } = mergeHooks(settings, JSON.parse(readFileSync(starter, 'utf8')))); } catch { /* an unreadable starter adds no hooks */ }
  }
  const n = added.allow.length + added.ask.length + added.deny.length + (added.defaultMode ? 1 : 0) + hooks.length;
  if (n && !dry) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(settings, null, 2) + '\n'); }
  return { added, hooks, file, changed: n > 0 };
}
