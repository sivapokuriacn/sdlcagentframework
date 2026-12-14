// The kinds of file a package is made of. Each kind reads one source and writes files into the package.
// A tool supports a kind when its targets/<tool>/target.json has that kind's settings (for example
// "commandsDir" for commands). Without them the kind is skipped and the build says so.
// Order matters: later kinds may replace files written by earlier ones (the overlay goes last).
// Handlers receive ctx = { root, target, targetName, config, mods, files, STARTER, addTree, notes }.
import { readFileSync, existsSync } from 'node:fs';
import { join, posix } from 'node:path';
import { listRoles, listTargets, loadAndCompile, applyModuleBlocks, selectedConnectors, validateSchema, loadWorkflows, workflowIndex, workflowDoc, MODE_LABEL } from './compile.mjs';
import { walk } from './fsutil.mjs';

const text = (p) => readFileSync(p, 'utf8');

const agents = {
  name: 'agents',
  build({ root, target, config, files }) {
    for (const role of listRoles(root)) {
      const r = loadAndCompile(root, role, { target, config });
      files.set(posix.join(target.agentsDir, `${role}${target.agentExt}`), Buffer.from(r.content));
    }
  },
};

// ---------- commands ----------
// Source: commands/<name>.json (name, description, agent, optional "only": [tools]) and commands/<name>.md (the body).
// {{args}} becomes the tool's own argument placeholder and {{agent}} the agent's name.
export function compileCommand(cmd, body, target) {
  const fill = (s) => s.replaceAll('{{agent}}', () => cmd.agent).replaceAll('{{args}}', () => target.commandArgs ?? '');
  const head = ['---', `description: ${JSON.stringify(cmd.description)}`, ...(target.commandFormat === 'copilot' ? [`agent: ${cmd.agent}`] : []), '---'];
  const intro = target.commandIntro ? `${fill(target.commandIntro)}\n\n` : '';
  return `${head.join('\n')}\n<!-- Compiled by tools/compile.mjs from ${cmd.source ?? `commands/${cmd.name}`}. DO NOT EDIT. -->\n\n${intro}${fill(body.trim())}\n`;
}

export function loadCommands(root) {
  const dir = join(root, 'commands');
  if (!existsSync(dir)) return [];
  const schema = JSON.parse(text(join(root, 'schema', 'command.schema.json')));
  const roles = listRoles(root);
  const targets = listTargets(root);
  const out = [];
  for (const [rel, data] of walk(dir)) {
    if (!rel.endsWith('.json')) continue;
    const cmd = JSON.parse(data.toString('utf8'));
    const name = rel.slice(0, -5);
    const errs = validateSchema(schema, cmd);
    if (cmd.name !== name) errs.push(`name "${cmd.name}" does not match the file name "${name}"`);
    if (!roles.includes(cmd.agent)) errs.push(`agent "${cmd.agent}" is not a role`);
    for (const t of cmd.only ?? []) if (!targets.includes(t)) errs.push(`only: unknown tool "${t}"`);
    if (!existsSync(join(dir, `${name}.md`))) errs.push(`missing commands/${name}.md`);
    if (errs.length) throw new Error(`commands/${rel}: invalid\n  ` + errs.join('\n  '));
    out.push({ ...cmd, body: text(join(dir, `${name}.md`)) });
  }
  return out;
}

const commands = {
  name: 'commands',
  build({ root, target, files, notes }) {
    const list = loadCommands(root);
    if (!list.length) return;
    if (!target.commandsDir) {
      notes.push(`${target.name}: no commandsDir in target.json, so ${list.length} commands were skipped`);
      return;
    }
    for (const c of list) {
      if (c.only && !c.only.includes(target.name)) continue;
      const out = compileCommand(c, c.body, target);
      if (/\{\{[a-z_]+\}\}/.test(out)) throw new Error(`commands/${c.name}: unresolved placeholder`);
      files.set(posix.join(target.commandsDir, `${c.name}${target.commandExt}`), Buffer.from(out));
    }
  },
};

// One command per workflow chosen in sdlc.config.json: /sdlc-<name>. Claude runs it in the main session, which can
// start subagents. Copilot hands it to the sdlc-lead agent through the prompt's agent line.
const guideDir = (target) => target.guideDir ?? '.sdlc-agents';

export function workflowCommand(w, target) {
  const slugged = (s) => s.replaceAll('{slug}', `<${w.slug}>`);
  const start = target.commandFormat === 'copilot' ? 'as a subagent' : 'with the Agent tool';
  const steps = w.steps.map((s, i) => {
    const notes = [s.when && `only if ${s.when}`, s.repeat].filter(Boolean).join('; ');
    return `${i + 1}. **${s.id}**: ${s.agent}, procedure "${s.procedure}". Reads: ${s.reads.map(slugged).join('; ')}. Writes: ${slugged(s.writes)}.${notes ? ` (${notes})` : ''}`;
  }).join('\n');
  const body = [
    `Run the ${w.name} workflow: ${w.description} It is for ${MODE_LABEL[w.mode]}.`,
    '',
    'Request: {{args}}',
    '',
    `If the request above is empty, ask me for the ${w.slug} name (kebab-case, used in every file name) and a two-line goal before you start.`,
    '',
    'Rules:',
    `- Start each step's agent ${start}. Give it the ${w.slug} name, the files to read, the file to write and my answers so far. It cannot see this chat.`,
    '- Do not do a step yourself.',
    '- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.',
    '- Summarise the result, list the open questions, and stop for my approval before the next step.',
    '- Do not skip, reorder or merge steps unless I say so, and tell me when I do.',
    `- Read ${guideDir(target)}/workflows/${w.name}.md first. It says what must exist before you start and when the workflow is done.`,
    '- If I ask you to resume, list the files below for the name and continue from the first missing one.',
    '',
    'Steps:',
    steps,
  ].join('\n');
  const cmd = { name: `sdlc-${w.name}`, description: w.description, agent: 'sdlc-lead', source: `workflows/${w.name}` };
  return compileCommand(cmd, body, { ...target, commandIntro: null });
}

const workflowCommands = {
  name: 'workflow-commands',
  build({ root, target, config, files, notes }) {
    const list = loadWorkflows(root, config);
    if (!list.length) return;
    if (!target.commandsDir) {
      notes.push(`${target.name}: no commandsDir in target.json, so ${list.length} workflow commands were skipped`);
      return;
    }
    for (const w of list) {
      const path = posix.join(target.commandsDir, `sdlc-${w.name}${target.commandExt}`);
      if (files.has(path)) throw new Error(`workflows/${w.name}.json and commands/sdlc-${w.name}.json both write ${path}`);
      const out = workflowCommand(w, target);
      if (/\{\{[a-z_]+\}\}/.test(out)) throw new Error(`workflows/${w.name}: unresolved placeholder`);
      files.set(path, Buffer.from(out));
    }
  },
};

const skills = {
  name: 'skills',
  build({ root, target, mods, files }) {
    const src = join(root, 'skills');
    if (!existsSync(src)) return;
    for (const [rel, data] of walk(src)) {
      if (!mods.disabled.has(rel.split('/')[0])) files.set(posix.join(target.skillsDir, rel), data);
    }
  },
};

// Starter files go under .sdlc-agents/starter/ and are copied into a project only when missing,
// so a team's edits are never overwritten on update.
const starter = {
  name: 'starter',
  build({ root, target, targetName, mods, files, STARTER, addTree }) {
    addTree(join(root, 'shared', 'starter'), STARTER);
    if (target.instructionsFile) {
      const t = text(join(root, 'shared', 'project-instructions.md'));
      files.set(posix.join(STARTER, target.instructionsFile), Buffer.from(applyModuleBlocks(t, mods.excludeTags, mods.allTags, 'shared/project-instructions.md').replaceAll('{{guide_dir}}', guideDir(target))));
    }
    addTree(join(root, 'targets', targetName, 'starter'), STARTER); // target starter files win over shared ones
  },
};

// Connector example file: one placeholder entry per MCP server the chosen options need. Every value stays TBD.
const connectors = {
  name: 'connectors',
  build({ root, target, config, files, STARTER }) {
    const conns = selectedConnectors(root, config);
    const ex = target.mcpExample;
    if (ex && conns.length) {
      const envName = (s) => s.toUpperCase().replace(/-/g, '_');
      const entries = Object.fromEntries(conns.map((c) => [c.server, {
        type: 'http',
        url: 'TBD',
        headers: { Authorization: ex.auth === 'input' ? `Bearer \${input:TBD_${envName(c.server)}_TOKEN}` : `Bearer \${TBD_${envName(c.server)}_TOKEN_ENV_VAR}` },
      }]));
      const comment = ex.auth === 'input'
        ? `EXAMPLE, generated from sdlc.config.json for: ${conns.map((c) => `${c.server} (${c.labels.join(' + ')})`).join(', ')}. Copy to ${ex.path.replace('.example', '')}, delete this _comment line, replace every TBD, then start each server from VS Code. Never put a token in this file: VS Code asks for it through the inputs below. Check the current VS Code MCP docs, because the format changes.`
        : `EXAMPLE, generated from sdlc.config.json for: ${conns.map((c) => `${c.server} (${c.labels.join(' + ')})`).join(', ')}. Copy to ${ex.path.replace('.example', '')}, delete this _comment line, replace every TBD, then run /mcp to authorise. Never put a token in this file: use \${ENV_VAR} and set the variable on your machine. Shared with the team if committed, so commit only if the servers are approved for everyone.`;
      const doc = { _comment: comment, [ex.rootKey]: entries };
      if (ex.auth === 'input') doc.inputs = conns.map((c) => ({ type: 'promptString', id: `TBD_${envName(c.server)}_TOKEN`, description: 'TBD', password: true }));
      files.set(posix.join(STARTER, ex.path), Buffer.from(JSON.stringify(doc, null, 2) + '\n'));
    }
    const setup = posix.join(STARTER, 'docs/reference/mcp-setup.md');
    if (files.has(setup)) {
      const rows = conns.length
        ? conns.map((c) => `| ${c.labels.join(' + ')} | ${c.server} | TBD | TBD | TBD | TBD |`).join('\n')
        : '| (no connector selected in sdlc.config.json) | | | | | |';
      files.set(setup, Buffer.from(files.get(setup).toString('utf8').replace('{{connector_rows}}', rows)));
    }
  },
};

const workflow = {
  name: 'workflow',
  build({ root, target, config, mods, files }) {
    const p = join(root, 'shared', 'WORKFLOW.md');
    if (!existsSync(p)) return;
    const skillsList = [...mods.enabled].map(([n, d]) => `- \`${n}\`: ${d}`).join('\n');
    const workflows = loadWorkflows(root, config);
    const index = workflowIndex(workflows);
    files.set(`${guideDir(target)}/WORKFLOW.md`, Buffer.from(text(p).replace('{{workflow_index}}', () => index).replace('{{skills_list}}', () => skillsList).replaceAll('{{guide_dir}}', guideDir(target))));
    for (const w of workflows) files.set(`${guideDir(target)}/workflows/${w.name}.md`, Buffer.from(workflowDoc(w)));
  },
};

// The overlay mirrors the output layout. A file there adds to or replaces a framework file, so a target can
// ship its own version of any skill.
const overlay = {
  name: 'overlay',
  build({ root, targetName, addTree }) {
    addTree(join(root, 'targets', targetName, 'overlay'), '');
  },
};

const install = {
  name: 'install',
  build({ root, targetName, files }) {
    const p = join(root, 'targets', targetName, 'INSTALL.md');
    if (existsSync(p)) files.set('.sdlc-agents/INSTALL.md', readFileSync(p));
  },
};

export const KINDS = [agents, commands, workflowCommands, skills, starter, connectors, workflow, overlay, install];
