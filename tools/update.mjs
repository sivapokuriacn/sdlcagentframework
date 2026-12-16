#!/usr/bin/env node
// Updates a project that already uses the framework: pulls the latest framework, saves the project's work in git,
// reinstalls the agents, commands, skills and guides, rebuilds the connector files and runs the agent checks.
//   node tools/update.mjs                         asks for the project folder
//   node tools/update.mjs ~/work/app --yes        no questions
// Flags: --tool claude|copilot (otherwise found from the project), --bundle <name> (otherwise the one recorded at install), --dry-run (shows what would change, writes nothing), --no-permissions (do not touch .claude/settings.json), --narrow-permissions (allow only named commands instead of all of Bash),
// --no-pull (skip git pull in the framework folder), --yes (answer yes to every question). Node 20, no dependencies.
// Your docs/, code, project instructions file, settings and connector file are never overwritten. It never pushes.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { walk } from './fsutil.mjs';
import { loadTarget, listTargets } from './compile.mjs';
import { applyPermissions } from './permissions.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const STARTER = '.sdlc-agents/starter/';

// ---------- pure helpers (tested) ----------

// Which tool a project uses, from the folders an install leaves. Returns { tool } or { error }.
export function detectTool(dir, wanted = null) {
  const found = [];
  if (existsSync(join(dir, '.claude', 'sdlc'))) found.push('claude');
  if (existsSync(join(dir, '.github', 'sdlc'))) found.push('copilot');
  if (wanted) return found.includes(wanted) ? { tool: wanted } : { error: `this project has no ${wanted} install (found: ${found.join(', ') || 'none'}). Run init.sh to install it first.` };
  if (found.length === 1) return { tool: found[0] };
  if (!found.length) return { error: 'no SDLC agents are installed in this project. Run init.sh to set it up first.' };
  return { error: 'both a Claude and a Copilot install were found. Add --tool claude or --tool copilot.' };
}

// The agent files a bundle keeps, as install.mjs works them out. Throws on an unknown bundle.
export function bundleAgents(bundle, target) {
  const bundles = JSON.parse(readFileSync(join(root, 'bundles.json'), 'utf8'));
  if (!bundles[bundle]) throw new Error(`unknown bundle "${bundle}" (have: ${Object.keys(bundles).join(', ')})`);
  return bundles[bundle].map((r) => `${r}${target.agentExt}`);
}

// The bundle a project was installed with (install.mjs records it), or null.
export function recordedBundle(dest) {
  const f = join(dest, '.sdlc-agents', 'install.json');
  try { return JSON.parse(readFileSync(f, 'utf8')).bundle ?? null; } catch { return null; }
}

// What the framework ships now that the project's install did not: per axis, values added and removed.
export function configDiff(before, after) {
  const out = [];
  for (const k of new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])) {
    const a = before?.[k] ?? [], b = after?.[k] ?? [];
    const added = b.filter((x) => !a.includes(x)), removed = a.filter((x) => !b.includes(x));
    if (added.length || removed.length) out.push({ axis: k, added, removed });
  }
  return out;
}

// What an update would change: framework files that are new or differ from the project's copy.
// Starter files are left alone when they exist (the project's edits win); the connector file is kept.
export function planUpdate(pkgDir, dest, target, bundle = null) {
  const changed = [], added = [];
  const allow = bundle ? new Set(bundleAgents(bundle, target)) : null;
  for (const [rel] of walk(pkgDir)) {
    const from = join(pkgDir, rel);
    if (allow && rel.startsWith(`${target.agentsDir}/`) && !allow.has(rel.slice(target.agentsDir.length + 1))) continue;
    if (rel === `${target.guideDir}/connectors/sdlc.connectors.json`) { if (!existsSync(join(dest, rel))) added.push(rel); continue; }
    const to = join(dest, rel.startsWith(STARTER) ? rel.slice(STARTER.length) : rel);
    if (rel.startsWith(STARTER)) { // the pristine copy always refreshes; the live starter file only if missing
      const pristine = join(dest, rel);
      if (!existsSync(pristine)) added.push(rel); else if (!readFileSync(from).equals(readFileSync(pristine))) changed.push(rel);
      if (!existsSync(to)) added.push(rel.slice(STARTER.length));
      continue;
    }
    if (!existsSync(to)) added.push(rel);
    else if (!readFileSync(from).equals(readFileSync(to))) changed.push(rel);
  }
  return { changed, added };
}

// ---------- helpers ----------

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', ...opts });
const out = (r) => `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
const git = (cwd, ...args) => run('git', ['-C', cwd, ...args]);

function makeAsk() {
  if (process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ask = (q) => new Promise((res) => rl.question(q, res));
    ask.close = () => rl.close();
    return ask;
  }
  let lines = null;
  const ask = async (q) => {
    if (lines === null) { lines = []; for await (const c of process.stdin) lines.push(...String(c).split(/\r?\n/)); }
    process.stdout.write(q);
    const a = lines.shift() ?? '';
    process.stdout.write(`${a}\n`);
    return a;
  };
  ask.close = () => {};
  return ask;
}

function main() {
  const args = process.argv.slice(2);
  const flag = (n) => args.includes(n);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  if (flag('--help') || flag('-h')) {
    console.log('usage: update.sh [project-folder] [--tool claude|copilot] [--bundle <name>] [--dry-run] [--no-pull] [--no-permissions] [--narrow-permissions] [--yes]');
    return 0;
  }
  const yes = flag('--yes'), dry = flag('--dry-run'), narrow = flag('--narrow-permissions');
  const positional = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--tool' && args[i - 1] !== '--bundle');
  const fail = (m) => { console.error(`error: ${m}`); return 1; };
  return (async () => {
    const ask = makeAsk();
    try {
      console.log('SDLC agent framework: update\n');
      let projectArg = positional[0];
      if (!projectArg) projectArg = (await ask('Project folder to update: ')).trim();
      if (!projectArg) return fail('no project folder given');
      const dest = resolve(process.env.SDLC_CALLER_DIR ?? process.cwd(), projectArg.replace(/^~(?=$|\/)/, process.env.HOME ?? '~')); // the launchers cd into the framework, so relative paths are read from where you ran them
      if (!existsSync(dest)) return fail(`project folder not found: ${dest}`);
      const wanted = opt('--tool');
      if (wanted && !listTargets(root).includes(wanted)) return fail(`unknown tool "${wanted}" (have: ${listTargets(root).join(', ')})`);
      const d = detectTool(dest, wanted);
      if (d.error) return fail(d.error);
      const target = loadTarget(root, d.tool);
      console.log(`Project: ${dest}\nTool:    ${d.tool}\n`);

      // 1. the framework itself
      console.log('1. Getting the latest framework');
      const isRepo = git(root, 'rev-parse', '--is-inside-work-tree').status === 0;
      if (flag('--no-pull') || dry) console.log(`   skipped${dry ? ' (dry run)' : ''}; using the framework as it is on disk`);
      else if (!isRepo) console.log('   this framework folder is not a git clone, so there is nothing to pull; using it as it is');
      else {
        const before = out(git(root, 'log', '--oneline', '-1'));
        const p = git(root, 'pull', '--ff-only');
        if (p.status !== 0) return fail(`git pull failed in ${root}:\n${out(p)}\nFix that (or use --no-pull to update from what is on disk) and run this again.`);
        const after = out(git(root, 'log', '--oneline', '-1'));
        console.log(before === after ? `   already up to date: ${after}` : `   ${before}\n   -> ${after}`);
      }

      const pkgDir = join(root, 'packages', d.tool);
      if (!existsSync(pkgDir)) return fail(`packages/${d.tool}/ not found in the framework. Run: npm run pack`);
      let bundle = opt('--bundle') ?? recordedBundle(dest);
      if (bundle) { try { bundleAgents(bundle, target); } catch (e) { return fail(e.message); } console.log(`Bundle: ${bundle} (only its agents are updated)\n`); }
      const readManifest = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')).config ?? null; } catch { return null; } };
      const diff = configDiff(readManifest(join(dest, '.sdlc-agents', 'MANIFEST.json')), readManifest(join(pkgDir, '.sdlc-agents', 'MANIFEST.json')));
      const plan = planUpdate(pkgDir, dest, target, bundle);
      const show = (label, list) => { if (list.length) { console.log(`   ${label} ${list.length}:`); list.slice(0, 12).forEach((f) => console.log(`     ${f}`)); if (list.length > 12) console.log(`     ... and ${list.length - 12} more`); } };
      console.log(`\n2. What would change`);
      show('changed', plan.changed); show('new', plan.added);
      if (!plan.changed.length && !plan.added.length) console.log('   nothing: this project already has the latest files');
      if (diff.length) {
        console.log('\n   The framework now ships different contents than when you installed (its sdlc.config.json changed):');
        for (const d of diff) console.log(`     ${d.axis}: ${[...d.added.map((x) => `+${x}`), ...d.removed.map((x) => `-${x}`)].join(' ')}`);
      }
      if (dry) { console.log('\nDry run: nothing was written.'); return 0; }

      // 2. save the project's work so the update can be undone
      console.log('\n3. Saving your work first');
      const inGit = git(dest, 'rev-parse', '--is-inside-work-tree').status === 0;
      if (!inGit) console.log('   this project is not a git repository, so the update cannot be undone with git. Copy the folder first if that matters.');
      else if (!out(git(dest, 'status', '--porcelain'))) console.log('   nothing uncommitted');
      else {
        console.log(out(git(dest, 'status', '--short')).split('\n').slice(0, 10).map((l) => `   ${l}`).join('\n'));
        const a = yes ? 'y' : (await ask('   Commit these changes first as "Before SDLC agents update"? [Y/n] ')).trim().toLowerCase();
        if (a === 'n' || a === 'no') console.log('   not committed. The update will mix with these changes.');
        else {
          const c = git(dest, 'add', '-A'); const m = c.status === 0 ? git(dest, 'commit', '-q', '-m', 'Before SDLC agents update') : c;
          if (m.status !== 0) {
            const noId = /identity unknown|unable to auto-detect email|no email was given/i.test(out(m));
            return fail(noId
              ? `git does not know who you are in this project, so it cannot commit. Set it once, then run this again:\n  git -C "${dest}" config user.name "Your Name"\n  git -C "${dest}" config user.email "you@your-company.com"`
              : `could not commit:\n${out(m)}\nCommit your work yourself, then run this again.`);
          }
          console.log('   committed');
        }
      }

      // 3. install, rebuild the connector files, check
      console.log('\n4. Installing the update');
      const inst = run('node', [join(root, 'tools', 'install.mjs'), dest, '--target', d.tool, ...(bundle ? ['--bundle', bundle] : [])]);
      if (inst.status !== 0) return fail(`install failed:\n${out(inst)}`);
      console.log(out(inst).split('\n').filter((l) => l.startsWith('installed')).map((l) => `   ${l}`).join('\n'));

      console.log('\n5. Rebuilding the connector files');
      const conn = join(dest, target.guideDir, 'connectors', 'connect.mjs');
      if (existsSync(conn)) {
        const c = run('node', [conn], { cwd: dest });
        console.log(out(c).split('\n').filter(Boolean).map((l) => `   ${l}`).join('\n'));
        if (c.status !== 0) console.log('   connect.mjs reported a problem (above). Your connector file was not touched.');
      } else console.log('   no connect script in this project, skipped');

      if (d.tool === 'claude' && !flag('--no-permissions')) {
        console.log('\n6. Permissions (so Claude stops asking before routine commands and file edits)');
        const peek = applyPermissions(dest, { dry: true, narrow });
        if (peek.skipped) console.log(`   ${peek.skipped}`);
        else if (!peek.changed) console.log('   already applied');
        else {
          console.log(`   allow: ${peek.added.allow.includes('Bash') ? 'every Bash command' : `${peek.added.allow.length} named commands`}; still ask: ${peek.added.ask.length} (git push, merges, publishing, curl, sudo ...); new protections: ${peek.added.deny.length}${peek.added.defaultMode ? `; mode: ${peek.added.defaultMode} (file edits in the project are not asked about)` : ''}. ${peek.hooks.length ? `; wiring ${peek.hooks.length} missing safety hook(s)` : ''}. The safety hooks still block secrets and force-push.`);
          const a = yes ? 'y' : (await ask('   Add them to .claude/settings.json? [Y/n] ')).trim().toLowerCase();
          if (a === 'n' || a === 'no') console.log('   skipped');
          else { applyPermissions(dest, { narrow }); console.log('   added to .claude/settings.json (commit it so the team shares it)'); }
        }
      }

      console.log('\n7. Running the agent checks');
      const ev = join(dest, target.guideDir, 'evals', 'run.mjs');
      let evalOk = true;
      if (existsSync(ev)) {
        const e = run('node', [ev], { cwd: dest });
        const lines = out(e).split('\n').filter(Boolean);
        console.log(lines.slice(-4).map((l) => `   ${l}`).join('\n'));
        evalOk = e.status === 0;
      } else console.log('   no checks in this project, skipped');

      if (inGit) { console.log('\n8. Files changed in your project'); console.log(out(git(dest, 'status', '--short')).split('\n').slice(0, 15).map((l) => `   ${l}`).join('\n') || '   none'); }

      console.log(`\n${evalOk ? 'Update finished.' : 'Update finished, but the agent checks failed. See above.'}\nNext:`);
      console.log('  1. Start a new Claude Code session (or reload VS Code for Copilot). Open sessions keep the old agents.');
      console.log('  2. Run /sdlc-agents to see the agents. For work already under way, run /sdlc-status <name>.');
      if (inGit) console.log(`  3. Share it with your team:  cd "${dest}" && git add -A && git commit -m "Update SDLC agents" && git push`);
      if (inGit) console.log(`  To undo:  cd "${dest}" && git checkout -- ${target.guideDir.split('/')[0]} .sdlc-agents   (only before you commit the update)`);
      return evalOk ? 0 : 1;
    } finally { ask.close(); }
  })();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve(main()).then((c) => process.exit(c ?? 0));
}
