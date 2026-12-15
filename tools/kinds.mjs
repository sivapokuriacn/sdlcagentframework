// The kinds of file a package is made of. Each kind reads one source and writes files into the package.
// A tool supports a kind when its targets/<tool>/target.json has that kind's settings (for example
// "commandsDir" for commands). Without them the kind is skipped and the build says so.
// Order matters: later kinds may replace files written by earlier ones (the overlay goes last).
// Handlers receive ctx = { root, target, targetName, config, mods, files, STARTER, addTree, notes }.
import { readFileSync, existsSync } from 'node:fs';
import { join, posix } from 'node:path';
import { listRoles, listTargets, loadAndCompile, connectorGrants, applyModuleBlocks, selectedConnectors, validateSchema, loadWorkflows, loadCatalog, workflowIndex, workflowDoc, MODE_LABEL, stepNotes, sharedRules } from './compile.mjs';
import { walk } from './fsutil.mjs';
import { integrationFiles, mergeMcp } from './integrations.mjs';

const text = (p) => readFileSync(p, 'utf8');

// A CI entry builds only the stacks the project chose. An entry left with no stack is dropped.
export function forStacks(integrations, stacks) {
  const ci = (integrations.ci ?? []).map((c) => ({ ...c, stacks: c.stacks.filter((s) => stacks.includes(s)) })).filter((c) => c.stacks.length);
  return { ...integrations, ci };
}

const agents = {
  name: 'agents',
  build({ root, target, config, files }) {
    const grants = connectorGrants(root, config).byRole; // MCP tools each role may call, from the config
    for (const role of listRoles(root)) {
      const r = loadAndCompile(root, role, { target, config, extraTools: grants.get(role) ?? [] });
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
    const notes = stepNotes(s).join('; ');
    return `${i + 1}. **${s.id}**: ${s.agent}, procedure "${s.procedure}". Reads: ${s.reads.map(slugged).join('; ')}. Writes: ${slugged(s.writes)}.${notes ? ` (${notes})` : ''}`;
  }).join('\n');
  const sr = sharedRules(w);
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
    ...sr.before.map((b) => `- ${b}`),
    '- Summarise the result, list the open questions, and stop for my approval before the next step.',
    `- ${sr.auto}`,
    `- ${sr.loop}`,
    `- ${sr.records}`,
    `- ${sr.tools}`,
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

// ---------- path rules ----------
// Source: rules/<name>.json (name, description, paths) and rules/<name>.md. A stack names the rules it brings in
// modules.json (stacks.<name>.rules), so a rule is built only when its stack is chosen. The tool loads the file only
// when the agent works on a matching path: Claude uses "paths", Copilot uses "applyTo".
export function loadRules(root, config) {
  const cat = loadCatalog(root);
  const names = [...new Set(config.stacks.flatMap((s) => cat.stacks?.[s]?.rules ?? []))];
  return names.map((name) => {
    const j = join(root, 'rules', `${name}.json`), m = join(root, 'rules', `${name}.md`);
    if (!existsSync(j) || !existsSync(m)) throw new Error(`modules.json: rule "${name}" needs rules/${name}.json and rules/${name}.md`);
    const r = JSON.parse(text(j));
    const errs = [];
    if (r.name !== name) errs.push(`name "${r.name}" does not match the file name "${name}"`);
    if (typeof r.description !== 'string' || !r.description) errs.push('description is required');
    if (!Array.isArray(r.paths) || !r.paths.length || r.paths.some((p) => typeof p !== 'string' || !p)) errs.push('paths must be a non-empty list of globs');
    if (errs.length) throw new Error(`rules/${name}.json: invalid\n  ` + errs.join('\n  '));
    return { ...r, body: text(m) };
  });
}

export function compileRule(rule, target) {
  const head = target.rulesFormat === 'copilot-applyTo'
    ? ['---', `description: ${JSON.stringify(rule.description)}`, `applyTo: ${JSON.stringify(rule.paths.join(','))}`, '---']
    : ['---', 'paths:', ...rule.paths.map((p) => `  - ${JSON.stringify(p)}`), '---'];
  return `${head.join('\n')}\n<!-- Compiled by tools/compile.mjs from rules/${rule.name}. DO NOT EDIT. -->\n\n${rule.body.trim()}\n`;
}

const rules = {
  name: 'rules',
  build({ root, target, config, files, notes }) {
    const list = loadRules(root, config);
    if (!target.rulesDir) {
      if (list.length) notes.push(`${target.name}: no rulesDir in target.json, so ${list.length} path rules were skipped`);
      return;
    }
    for (const r of list) files.set(posix.join(target.rulesDir, `sdlc-${r.name}${target.rulesExt}`), Buffer.from(compileRule(r, target)));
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

// The MCP setup guide: one row per server the chosen options and integrations.mcp / integrations.rag need.
// The MCP config files themselves come from the integrations kind below. Tokens are only ever ${ENV_VAR} names.
const connectors = {
  name: 'connectors',
  build({ root, target, config, files, STARTER }) {
    const servers = mergeMcp(selectedConnectors(root, config), config.integrations);
    const setup = posix.join(STARTER, 'docs/reference/mcp-setup.md');
    if (files.has(setup)) {
      const rows = servers.length
        ? servers.map((c) => `| ${c.labels.join(' + ') || 'integration'} | ${c.server} | project | ${c.command ? `runs ${c.command}${(c.envVars ?? []).length ? `, env ${c.envVars.join(', ')}` : ''}` : c.tokenEnv ? `token in env ${c.tokenEnv}` : 'TBD'} | TBD | TBD |`).join('\n')
        : '| (no connector selected in sdlc.config.json) | | | | | |';
      files.set(setup, Buffer.from(files.get(setup).toString('utf8').replaceAll('{{guide_dir}}', guideDir(target)).replace('{{connector_rows}}', rows)));
    }
  },
};

// REST and search scripts, hooks, event triggers and the connectors guide, all from config.integrations.
// Scripts and hook programs are framework files (overwritten on update). The MCP files, settings.json and trigger
// workflows are starter files, copied only when missing. The package also gets connectors/sdlc.connectors.json, the one
// file a project edits, and connectors/connect.mjs, which applies it with the same generator the build uses.
// Everything connector-specific lives in <guideDir>/connectors/. The project file sits next to the generated files so
// it is easy to find. Unzipping a newer package over a project replaces it, so install.mjs keeps an existing copy and
// the INSTALL notes say to commit it first.
const integrations = {
  name: 'integrations',
  build({ root, target, config, files, STARTER, notes }) {
    const dir = guideDir(target);
    const workflowNames = loadWorkflows(root, config).map((w) => w.name);
    const r = integrationFiles({ optionConns: selectedConnectors(root, config), integrations: forStacks(config.integrations ?? {}, config.stacks), target, workflowNames, grants: connectorGrants(root, config) });
    for (const [rel, c] of r.files) files.set(rel, Buffer.from(c));
    for (const [rel, c] of r.starter) files.set(posix.join(STARTER, rel), Buffer.from(c));

    // Let the agents run the REST scripts without a prompt each time, as a suggestion the team merges.
    const sug = posix.join(STARTER, '.claude/settings.sdlc-suggested.json');
    if (files.has(sug)) {
      const j = JSON.parse(files.get(sug).toString('utf8'));
      const cat = loadCatalog(root);
      const lines = [...config.stacks.flatMap((st) => cat.stacks?.[st]?.allow ?? []), ...r.allow];
      j.permissions.allow.push(...lines.filter((l, i) => !j.permissions.allow.includes(l) && lines.indexOf(l) === i));
      files.set(sug, Buffer.from(JSON.stringify(j, null, 2) + '\n'));
    }

    // The project's one connector file, filled from this build's config, and the script that applies it.
    const project = {
      version: 1,
      $note: `Edit this file, then run: node ${dir}/connectors/connect.mjs . It writes the connector files for this project. Put only URLs and the NAME of the environment variable that holds each token here, never a token. Add or change connectors under "integrations" only. The block named $examples-copy-from-here is reference: copy an entry from it into the matching list in "integrations", then replace the example values. Anything in the $ blocks is ignored.`,
      options: Object.fromEntries(Object.keys(loadCatalog(root).connectors ?? {}).map((a) => [a, config[a] ?? []])),
      integrations: forStacks({ mcp: [], rest: [], rag: [], hooks: [], triggers: [], ci: [], ...(config.integrations ?? {}) }, config.stacks),
      '$examples-copy-from-here': config['$examples-copy-from-here'] ?? {},
    };
    files.set(`${dir}/connectors/sdlc.connectors.json`, Buffer.from(JSON.stringify(project, null, 2) + '\n'));
    files.set(`${dir}/connectors/connect.mjs`, readFileSync(join(root, 'tools', 'connect-cli.mjs')));
    files.set(`${dir}/connectors/lib/integrations.mjs`, readFileSync(join(root, 'tools', 'integrations.mjs')));
    files.set(`${dir}/connectors/connect.config.json`, Buffer.from(JSON.stringify({
      target: { name: target.name, guideDir: dir, mcpExample: target.mcpExample ?? null, hooks: target.hooks ?? null, triggers: target.triggers ?? null, mcpFormat: target.mcpFormat ?? null },
      connectors: loadCatalog(root).connectors ?? {},
      mcpTools: loadCatalog(root).mcpTools ?? {},
      roles: listRoles(root),
      agents: { dir: target.agentsDir, ext: target.agentExt, toolsFormat: target.toolsFormat, mcpFormat: target.mcpFormat ?? null },
      options: Object.fromEntries(Object.keys(loadCatalog(root).connectors ?? {}).map((a) => [a, loadCatalog(root).options?.[a] ?? []])),
      workflows: workflowNames,
    }, null, 2) + '\n'));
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

// The behavior contracts and the runner, so a project can check the agents it installed (node <guideDir>/evals/run.mjs)
// and run the same check in its own CI. Framework files: an update replaces them.
const evals = {
  name: 'evals',
  build({ root, target, files }) {
    const contracts = join(root, 'evals', 'contracts.json');
    if (!existsSync(contracts) || !target.agentsDir) return;
    const dir = `${guideDir(target)}/evals`;
    files.set(`${dir}/contracts.json`, readFileSync(contracts));
    files.set(`${dir}/run.mjs`, readFileSync(join(root, 'tools', 'eval-project.mjs')));
    files.set(`${dir}/lib/eval-core.mjs`, readFileSync(join(root, 'tools', 'eval-core.mjs')));
    files.set(`${dir}/eval.config.json`, Buffer.from(JSON.stringify({
      guideDir: guideDir(target),
      agentsDir: target.agentsDir,
      agentExt: target.agentExt,
      instructionsFile: target.instructionsFile,
      roles: listRoles(root),
      target: { name: target.name, toolMap: target.toolMap ?? null, mcpFormat: target.mcpFormat ?? null },
      scan: [target.agentsDir, guideDir(target), '.mcp.json', '.mcp.json.example', '.vscode/mcp.json', '.vscode/mcp.json.example', '.claude/settings.json', '.github/workflows', target.instructionsFile],
    }, null, 2) + '\n'));
    const readme = join(root, 'evals', 'README.md');
    if (existsSync(readme)) files.set(`${dir}/README.md`, readFileSync(readme));
  },
};

export const KINDS = [agents, commands, workflowCommands, skills, rules, starter, connectors, integrations, evals, workflow, overlay, install];
