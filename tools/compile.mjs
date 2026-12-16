#!/usr/bin/env node
// Compiles roles/<name>/{role,memories}.json into agent files.
//   --target <name>  stage the full set under dist/<name>/<agentsDir>/ (npm run pack builds the packages)
// Node 20, no dependencies. compileRole() is pure: same input, same bytes.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateIntegrations, integrationWarnings, optionConnectors, mcpGrants, mergeMcp } from './integrations.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_MIN_IMPORTANCE = 7;

// Built-in Claude target. targets/claude/target.json must stay identical (a test checks it).
export const CLAUDE_TARGET = {
  name: 'claude',
  agentsDir: '.claude/agents',
  agentExt: '.md',
  skillsDir: '.claude/skills',
  guideDir: '.claude/sdlc',
  instructionsFile: 'CLAUDE.md',
  toolsFormat: 'csv',
  mcpExample: { path: '.mcp.json.example', rootKey: 'mcpServers', auth: 'env' },
  subagents: 'agent-tool',
  commandsDir: '.claude/commands',
  commandExt: '.md',
  commandFormat: 'claude',
  commandArgs: '$ARGUMENTS',
  commandIntro: 'Use the `{{agent}}` agent for this task.',
  rulesDir: '.claude/rules',
  rulesExt: '.md',
  rulesFormat: 'claude-paths',
  hooks: 'claude-settings',
  triggers: 'github-actions',
};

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
const fill = (s, target, vars = {}) => {
  let out = s.replaceAll('{{skills_dir}}', target.skillsDir).replaceAll('{{agents_dir}}', target.agentsDir).replaceAll('{{guide_dir}}', target.guideDir ?? '.sdlc-agents').replaceAll('{{rules_dir}}', target.rulesDir ?? '').replaceAll('{{rules_ext}}', target.rulesExt ?? '').replaceAll('{{agent_ext}}', target.agentExt);
  for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{{${k}}}`, () => v);
  return out;
};
const bullet = (m, target, vars) => `- **${m.title}**${m.phase ? ` [${m.phase}]` : ''}: ${fill(oneLine(m.content), target, vars)}`;

// Map a Claude tool name to the target's name. mcp__server__tool -> server/tool when the target says so.
export function mapTool(tool, target) {
  if (!target.toolMap) return tool;
  if (target.toolMap[tool]) return target.toolMap[tool];
  const mcp = /^mcp__([A-Za-z0-9_-]+?)__([A-Za-z0-9_-]+)$/.exec(tool);
  if (mcp && target.mcpFormat === 'server/tool') return `${mcp[1]}/${mcp[2]}`;
  throw new Error(`target "${target.name}" has no mapping for tool "${tool}"`);
}

const toolsLine = (role, target, extraTools = []) => {
  const mapped = [...new Set([...role.tools, ...extraTools].map((t) => mapTool(t, target)))];
  if (role.subagents?.length) {
    // The agent may start only the subagents it names. Claude: Agent(a, b). Copilot: the agent tool plus an agents list.
    if (target.subagents === 'agent-tool') mapped.push(`Agent(${role.subagents.join(', ')})`);
    else if (target.subagents === 'agents-property') mapped.push('agent');
    else throw new Error(`target "${target.name}" does not support subagents`);
  }
  return target.toolsFormat === 'array' ? `tools: [${mapped.map((t) => `'${t}'`).join(', ')}]` : `tools: ${mapped.join(', ')}`;
};

// Claude aliases only apply to the claude target. Others set target.models to translate, or get no model line.
const modelFor = (role, target) => (target.models ? target.models[role.model] : role.model);

export function compileRole(role, memoriesFile, { minImportance = DEFAULT_MIN_IMPORTANCE, target = CLAUDE_TARGET, excludeTags = [], vars = {}, extraTools = [] } = {}) {
  const all = memoriesFile.memories.filter((m) => {
    const hit = (m.tags ?? []).some((t) => excludeTags.includes(t));
    if (hit && m.type === 'anti-trait') throw new Error(`anti-trait "${m.title}" is tagged for exclusion; aborting`);
    return !hit;
  });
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
    return items.length ? [`## ${heading}`, '', ...items.map((m) => bullet(m, target, vars)), ''] : [];
  };
  const lines = [
    '---',
    `name: ${role.name}`,
    `description: ${JSON.stringify(role.description)}`,
    toolsLine(role, target, extraTools),
    ...(role.subagents?.length && target.subagents === 'agents-property' ? [`agents: [${role.subagents.map((n) => `'${n}'`).join(', ')}]`] : []),
    ...(modelFor(role, target) ? [`model: ${modelFor(role, target)}`] : []),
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

export function listTargets(root) {
  const dir = join(root, 'targets');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'target.json')))
    .map((d) => d.name).sort();
}

export function loadTarget(root, name) {
  if (!listTargets(root).includes(name)) {
    throw new Error(`unknown target "${name}" (have: ${listTargets(root).join(', ') || 'none'})`);
  }
  const t = readJson(join(root, 'targets', name, 'target.json'));
  const errs = [];
  if (t.name !== name) errs.push(`name "${t.name}" does not match folder "${name}"`);
  for (const k of ['agentsDir', 'agentExt', 'skillsDir', 'toolsFormat']) if (typeof t[k] !== 'string') errs.push(`missing "${k}"`);
  if (!['csv', 'array'].includes(t.toolsFormat)) errs.push('toolsFormat must be csv or array');
  if (t.toolMap) {
    for (const [k, v] of Object.entries(t.toolMap)) if (/[*?]/.test(v)) errs.push(`toolMap "${k}": wildcard "${v}" is not allowed`);
  }
  if (errs.length) throw new Error(`targets/${name}/target.json: invalid\n  ` + errs.join('\n  '));
  return t;
}

// ---------- configuration: sdlc.config.json picks tools, stacks and domains from the modules.json catalog ----------
export function loadCatalog(root) {
  return readJson(join(root, 'modules.json'));
}

export function validateConfig(root, config) {
  const errs = validateSchema(readJson(join(root, 'schema', 'config.schema.json')), config);
  if (errs.length) return errs;
  const cat = loadCatalog(root);
  const have = listTargets(root);
  for (const t of config.tools) if (!have.includes(t)) errs.push(`tools: unknown tool "${t}" (have: ${have.join(', ')})`);
  for (const [kind, label] of [['stacks', 'stack'], ['domains', 'domain']]) {
    const known = Object.keys(cat[kind] ?? {});
    for (const n of config[kind]) if (!known.includes(n)) errs.push(`${kind}: unknown ${label} "${n}" (have: ${known.join(', ') || 'none'})`);
  }
  const opts = cat.options ?? {};
  for (const [axis, allowed] of Object.entries(opts)) {
    if (!(axis in config)) continue;
    for (const v of [].concat(config[axis])) if (!allowed.includes(v)) errs.push(`${axis}: unknown option "${v}" (have: ${allowed.join(', ')})`);
  }
  const aliases = ['sonnet', 'opus', 'haiku', 'fable', 'inherit'];
  for (const [r, v] of Object.entries(config.models ?? {})) {
    if (!listRoles(root).includes(r)) errs.push(`models: unknown role "${r}"`);
    if (!aliases.includes(v)) errs.push(`models.${r}: "${v}" is not one of ${aliases.join(', ')}`);
  }
  errs.push(...validateIntegrations(config.integrations, listRoles(root)));
  return errs;
}

// Notes for choices that are accepted but do not change the output yet. Printed by compile and pack.
export function configWarnings(root, config) {
  const cat = loadCatalog(root);
  const out = [];
  for (const [kind, label] of [['stacks', 'stack'], ['domains', 'domain']]) {
    for (const n of config[kind]) if (cat[kind]?.[n]?.planned) out.push(`${label} "${n}" is planned and has no content yet; nothing was added for it`);
  }
  const wired = cat.wired ?? [];
  const connOnly = (cat.connectorOnly ?? []).filter((a) => a in config && config[a].length > 0);
  const idle = Object.keys(cat.options ?? {}).filter((a) => !wired.includes(a) && !(cat.connectorOnly ?? []).includes(a) && a in config && config[a].length > 0);
  if (connOnly.length) out.push(`connector config only, no agents or docs yet: ${connOnly.join(', ')}`);
  if (idle.length) out.push(`recorded in the manifest but not built yet: ${idle.join(', ')}`);
  const grants = connectorGrants(root, config);
  const servers = mergeMcp(selectedConnectors(root, config), config.integrations);
  const none = servers.filter((s) => !s.command && !grants.perServer.has(s.server)).map((s) => s.server);
  if (none.length) out.push(`no tools are listed for the MCP server(s) ${none.join(', ')}, so no agent can call them yet: list the tools under integrations.mcp[].tools`);
  out.push(...integrationWarnings(config, listTargets(root).filter((n) => config.tools.includes(n)).map((n) => loadTarget(root, n))));
  return out;
}

export function loadConfig(root) {
  const p = join(root, 'sdlc.config.json');
  if (!existsSync(p)) throw new Error('sdlc.config.json not found. Copy the one from the framework repo and choose your tools, stacks and domains.');
  const config = readJson(p);
  const errs = validateConfig(root, config);
  if (errs.length) throw new Error('sdlc.config.json: invalid\n  ' + errs.join('\n  '));
  return config;
}

// One entry per MCP server the chosen options need, for example jira and confluence share "atlassian".
export function selectedConnectors(root, config) {
  return optionConnectors(loadCatalog(root).connectors, config);
}

// The MCP tools each role may call, from the catalog (modules.json mcpTools) and config.integrations.
export function connectorGrants(root, config) {
  return mcpGrants(loadCatalog(root).mcpTools, config, config.integrations);
}

// What the config switches on and off. Memory tags are "stack-<name>", "domain-<name>" and "tracker-<name>".
export function resolveModules(root, config) {
  const cat = loadCatalog(root);
  const enabled = new Map(Object.entries(cat.core?.skills ?? {}));
  const off = new Set();
  const excludeTags = [];
  for (const [kind, prefix] of [['domains', 'domain'], ['stacks', 'stack']]) {
    const chosen = new Set(config[kind]);
    for (const [name, mod] of Object.entries(cat[kind] ?? {})) {
      if (chosen.has(name)) for (const [s, d] of Object.entries(mod.skills ?? {})) enabled.set(s, d);
      else {
        excludeTags.push(`${prefix}-${name}`);
        for (const s of Object.keys(mod.skills ?? {})) off.add(s);
      }
    }
  }
  // Tracker procedures are tagged "tracker-<name>". They drop out when the config names a tracker list without that one.
  const trackers = cat.options?.tracker ?? [];
  if ((config.tracker ?? []).length) for (const t of trackers) if (!config.tracker.includes(t)) excludeTags.push(`tracker-${t}`);
  const disabled = new Set([...off].filter((s) => !enabled.has(s)));
  const allTags = [['domains', 'domain'], ['stacks', 'stack']].flatMap(([k, p]) => Object.keys(cat[k] ?? {}).map((n) => `${p}-${n}`)).concat(trackers.map((t) => `tracker-${t}`));
  return { enabled, disabled, excludeTags, allTags };
}

// Keeps or drops blocks written as "<!-- if:TAG -->" ... "<!-- endif -->" (own lines, no nesting).
// A block stays, without its markers, unless TAG is in excludeTags. An unknown TAG is an error.
export function applyModuleBlocks(text, excludeTags, knownTags, where = 'text') {
  const out = [];
  let open = null;
  let drop = false;
  for (const line of text.split('\n')) {
    const m = /^<!-- if:([a-z0-9-]+) -->$/.exec(line);
    if (m) {
      if (open) throw new Error(`${where}: block "${m[1]}" starts inside "${open}"`);
      if (!knownTags.includes(m[1])) throw new Error(`${where}: unknown module tag "${m[1]}"`);
      open = m[1]; drop = excludeTags.includes(m[1]);
    } else if (line === '<!-- endif -->') {
      if (!open) throw new Error(`${where}: endif without a block`);
      open = null; drop = false;
    } else if (!drop) out.push(line);
  }
  if (open) throw new Error(`${where}: block "${open}" is not closed`);
  return out.join('\n');
}

// ---------- workflows: workflows/<name>.json, chosen by "scenarios" in sdlc.config.json ----------
const DOC_FOLDERS = ['requirements', 'specs', 'design', 'security', 'stories', 'build', 'test-reports', 'deploy', 'reference', 'intake', 'approvals', 'reviews'];
export const MODE_LABEL = { greenfield: 'a new project', brownfield: 'existing code', both: 'new or existing code' };

// roleProcs: { roleName: [procedure titles] }. Returns a list of problems.
export function checkWorkflow(w, schema, roleProcs) {
  const errs = validateSchema(schema, w);
  if (errs.length) return errs;
  const ids = new Set();
  for (const s of w.steps) {
    if (ids.has(s.id)) errs.push(`step "${s.id}" appears twice`);
    if (s.onFail && !ids.has(s.onFail)) errs.push(`step "${s.id}": onFail "${s.onFail}" must name an earlier step`);
    ids.add(s.id);
    if (!roleProcs[s.agent]) errs.push(`step "${s.id}": agent "${s.agent}" is not a role`);
    else if (!roleProcs[s.agent].includes(s.procedure)) errs.push(`step "${s.id}": ${s.agent} has no procedure "${s.procedure}"`);
    for (const text of [...s.reads, s.writes]) {
      for (const m of text.matchAll(/docs\/([a-z-]+)\//g)) if (!DOC_FOLDERS.includes(m[1])) errs.push(`step "${s.id}": unknown folder "docs/${m[1]}/"`);
    }
  }
  return errs;
}

export function loadWorkflows(root, config) {
  const schema = readJson(join(root, 'schema', 'workflow.schema.json'));
  const roleProcs = Object.fromEntries(listRoles(root).map((r) => [r, readJson(join(root, 'roles', r, 'memories.json')).memories.filter((m) => m.type === 'procedure').map((m) => m.title)]));
  return (config.scenarios ?? []).map((name) => {
    const p = join(root, 'workflows', `${name}.json`);
    if (!existsSync(p)) throw new Error(`scenarios: no workflow file workflows/${name}.json`);
    const w = readJson(p);
    const errs = checkWorkflow(w, schema, roleProcs);
    if (w.name !== name) errs.push(`name "${w.name}" does not match the file name "${name}"`);
    if (errs.length) throw new Error(`workflows/${name}.json: invalid\n  ` + errs.join('\n  '));
    return w;
  });
}

const slugged = (text, w) => text.replaceAll('{slug}', `<${w.slug}>`);

export const MAX_ROUNDS = 3;

// Notes shown beside a step: its condition, repetition, the step it returns to on failure, and an always-stop mark.
export function stepNotes(s) {
  return [s.when && `only if ${s.when}`, s.repeat, s.onFail && `if it fails, send the findings back to "${s.onFail}", up to ${MAX_ROUNDS} rounds`, s.pause && 'always stop for my approval, even with --auto'].filter(Boolean);
}

// Rules every workflow shares, written once so all eight behave the same. The conductor cannot write files (it is
// read-only on purpose), so the intake, approval and verdict files are saved by the agent it starts next.
export function sharedRules(w) {
  const slug = `<${w.slug}>`;
  return {
    before: [
      `Step 0, preflight (before step 1): read the project instructions file to see the stack. Start the devops-engineer agent to check, with real command output, that the tools the stack needs are installed (for example java -version, node --version, python3 --version, docker --version, git rev-parse --is-inside-work-tree). Agents cannot install tools or ask me anything mid-run, so you ask me: say plainly what is missing and what cannot be verified without it, and ask me to install it or approve an install. If there is no git repository, ask me before running git init.`,
      `Intake (before step 1): ask me once, in one batch, for the decisions later steps depend on: the backend stack if the project instructions list more than one, the identity provider, the CI system, hosting, the rules for personal data, and, when there are screens, the UI component library, brand colours and font, and the design source (for example a Figma file), which the architect records in docs/reference/ui-guide.md. Ask only what applies to this workflow. In the same batch ask how to run: "approve after every step, or run all steps and stop only for blockers and major steps?" Skip that one question when the request contains --auto (run all) or --manual (approve every step). If I do not choose, approve every step. Each answer is a decision or "deferred, owner: <name>". Do not guess. Start the first step's agent and tell it to save my answers verbatim to docs/intake/${slug}.md before anything else. Every later agent reads that file. If it already exists, show it and ask whether it is still right.`,
    ],
    auto: `Run all steps (when I chose that, or the request contains --auto; remove the flag from the goal): do not stop after each step, and give a one-line progress report instead. Still stop and ask me when: a question only I can answer comes up, an output file is missing or a placeholder, the preflight found a missing tool, the round limit below is reached, a step is marked "always stop" (publish, deploy, rollout), or a step would merge or write through a connector (show it first and wait). When I chose approve every step, or the request contains --manual, stop after every step as above. Do not ask again during the run.`,
    loop: `Fix loop: when a step marked "if it fails" ends with REQUEST CHANGES, no-go or failing tests, start the named step's agent with the findings file and tell it to fix only those findings, then run the failed step again. Say the round number each time. After ${MAX_ROUNDS} rounds, or when a fix needs a decision only I can make, stop and ask me.`,
    records: `Records: you cannot write files. To record each approval, start the next step's agent and tell it to append this line verbatim to docs/approvals/${slug}.md before anything else: "<step id>: approved by the user on <date>: <their words>". With --auto write "<step id>: continued under --auto, not approved by the user". After the last step ask the last agent to append the final line. Never record an approval I did not give. Tell each reviewer to begin its reply with "Verdict: APPROVE" or "Verdict: REQUEST CHANGES", and have the next agent save that reply verbatim to docs/reviews/${slug}.md.`,
    tools: `Your own tools: you are the conductor, not the engineer. Do not run commands, edit files or write scripts yourself, and never inspect files or test results with Bash, python, sed or a heredoc. Read files and test results with Read and Grep. If you need a command run (a build, a test, a version check), start the engineer, qa-engineer or devops-engineer agent to run it and report the real output.`,
  };
}

// One compact paragraph for the conductor and the router. The files each step reads and writes are in WORKFLOW.md.
export function workflowSummary(workflows) {
  return workflows.map((w) => `${w.name} (${MODE_LABEL[w.mode]}, slug <${w.slug}>): ${w.steps.map((s, i) => `${i + 1}. ${s.agent} "${s.procedure}"${s.when ? ` if ${s.when}` : ''}${s.repeat ? ` (${s.repeat})` : ''}`).join('; ')}`).join('. ') + '.';
}

// Markdown tables for WORKFLOW.md.
export function workflowTables(workflows) {
  return workflows.map((w) => {
    const rows = w.steps.map((s, i) => {
      const notes = stepNotes(s).join('; ');
      return `| ${i + 1} | ${s.agent} | ${s.procedure} | ${s.reads.map((r) => slugged(r, w)).join('; ')} | ${slugged(s.writes, w)} | ${notes} |`;
    });
    return [`### ${w.name}`, '', `${w.description} For ${MODE_LABEL[w.mode]}. File names use the slug \`<${w.slug}>\`.`, '', '| # | Agent | Procedure | Reads | Writes | Notes |', '|---|---|---|---|---|---|', ...rows, ''].join('\n');
  }).join('\n');
}

// The short index in WORKFLOW.md: one row per chosen workflow, linking to its own file.
export function workflowIndex(workflows) {
  if (!workflows.length) return '_No workflow was chosen for this package._\n';
  const rows = workflows.map((w) => `| [${w.name}](workflows/${w.name}.md) | ${MODE_LABEL[w.mode]} | ${w.useWhen} | \`/sdlc-${w.name}\` |`);
  return ['| Workflow | For | Use it when | Command |', '|---|---|---|---|', ...rows, ''].join('\n');
}

// One file per workflow, <guideDir>/workflows/<name>.md. Agents read only the file for the workflow they run.
export function workflowDoc(w) {
  const sl = (t) => slugged(t, w);
  const steps = w.steps.map((s, i) => {
    const notes = stepNotes(s).join('; ');
    return `| ${i + 1} | ${s.agent} | ${s.procedure} | ${s.reads.map(sl).join('; ')} | ${sl(s.writes)} | ${notes} |`;
  });
  const sr = sharedRules(w);
  return [
    `# ${w.name}`, '',
    w.description, '',
    `For: ${MODE_LABEL[w.mode]}. Slug: \`<${w.slug}>\`, used in every file name. Command: \`/sdlc-${w.name} <${w.slug}> <goal>\`.`, '',
    '## Use it when', '', sl(w.useWhen), '',
    '## Before you start', '', ...w.before.map((b) => `- ${sl(b)}`), '',
    '## Before step 1', '', ...sr.before.map((b) => `- ${b}`), '',
    '## Steps', '',
    'Each step stops for your approval unless you start with --auto. The agent for the next step reads the file the previous one wrote.', '',
    '| # | Agent | Procedure | Reads | Writes | Notes |', '|---|---|---|---|---|---|', ...steps, '',
    '## Hands-off, fix loops and records', '', `- ${sr.auto}`, `- ${sr.loop}`, `- ${sr.records}`, `- ${sr.tools}`, '',
    '## Done when', '', ...w.doneWhen.map((d) => `- ${sl(d)}`), '',
    '## Example', '', `\`/sdlc-${w.name} ${w.example}\``, '',
  ].join('\n');
}

// A conductor may start only roles that exist, never itself, and never another conductor (subagents cannot start subagents).
export function checkSubagents(role, roleNames, conductors) {
  const errs = [];
  for (const n of role.subagents ?? []) {
    if (n === role.name) errs.push(`subagents: "${n}" cannot start itself`);
    else if (!roleNames.includes(n)) errs.push(`subagents: unknown role "${n}"`);
    else if (conductors.includes(n)) errs.push(`subagents: "${n}" has subagents of its own; a subagent cannot start subagents`);
  }
  return errs;
}

export function loadAndCompile(root, name, opts = {}) {
  const config = opts.config ?? loadConfig(root);
  const mods = resolveModules(root, config);
  const vars = { workflows_summary: workflowSummary(loadWorkflows(root, config)), ...(opts.vars ?? {}) };
  const s = schemas(root);
  const dir = join(root, 'roles', name);
  if (!existsSync(dir)) throw new Error(`unknown role "${name}"`);
  const role = readJson(join(dir, 'role.json'));
  const modelOverride = config.models?.[name]; // sdlc.config.json "models" beats the role default
  if (modelOverride) role.model = modelOverride;
  const memories = readJson(join(dir, 'memories.json'));
  const errs = [
    ...validateRole(role, s.role).map((e) => `role.json ${e}`),
    ...(role.name !== name ? [`role.json: name "${role.name}" does not match folder "${name}"`] : []),
    ...validateMemories(memories, s.memory).map((e) => `memories.json ${e}`),
    ...checkSubagents(role, listRoles(root), listRoles(root).filter((r) => (readJson(join(root, 'roles', r, 'role.json')).subagents ?? []).length > 0)).map((e) => `role.json ${e}`),
    ...(role.requires ?? [])
      .filter((r) => !mods.disabled.has(r) && !existsSync(join(root, 'skills', r, 'SKILL.md')))
      .map((r) => `role.json: required skill "${r}" not found in skills/`),
  ];
  if (errs.length) throw new Error(`${name}: invalid\n  ` + errs.join('\n  '));
  return compileRole(role, memories, { ...opts, vars, excludeTags: [...new Set([...(opts.excludeTags ?? []), ...mods.excludeTags])] });
}

export function parseArgs(argv) {
  const o = { names: [], all: false, bundle: null, stdout: false, target: 'claude', excludeTags: [], minImportance: DEFAULT_MIN_IMPORTANCE };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') o.all = true;
    else if (a === '--stdout') o.stdout = true;
    else if (a === '--bundle') o.bundle = argv[++i];
    else if (a === '--target') o.target = argv[++i];
    else if (a === '--exclude-tag') o.excludeTags.push(argv[++i]);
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
  if (selected.size === 0) throw new Error('nothing to compile. Usage: compile.mjs [names...] [--all] [--bundle <name>] [--target <name>] [--exclude-tag <tag>] [--min-importance N] [--stdout]');
  const names = [...selected].sort();
  for (const n of names) if (!available.includes(n)) throw new Error(`unknown role "${n}"`);
  const target = loadTarget(root, o.target);
  const config = loadConfig(root);
  configWarnings(root, config).forEach((w) => console.error(`warning: ${w}`));
  // Output is staged under dist/<target>/ for inspection. tools/pack.mjs builds the shipped packages.
  const out = join(root, 'dist', target.name, target.agentsDir);
  if (!o.stdout) mkdirSync(out, { recursive: true });
  for (const n of names) {
    const r = loadAndCompile(root, n, { minImportance: o.minImportance, target, excludeTags: o.excludeTags, config });
    r.warnings.forEach((w) => console.error(`warning: ${w}`));
    if (o.stdout) process.stdout.write(r.content);
    else {
      writeFileSync(join(out, `${n}${target.agentExt}`), r.content);
      console.error(`compiled ${n}: ${r.emitted}/${r.total} entries, ${r.nonBlank} lines`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
