// The checks behind the behavior contracts. Pure: it works on agent text it is given and reads no file, so the
// framework (which checks the packages it builds) and a project (which checks the agents it installed) share it.
// It is shipped into every package, so it imports nothing.

export const SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key id'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'a GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/, 'a GitHub token'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}\b/, 'an Anthropic API key'],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, 'a Slack token'],
];

export function splitTools(v) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of v) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// A Claude tool name in this target's words: Read -> read for Copilot, mcp__a__b -> a/b where the target says so.
export function ownTool(name, target) {
  if (!target.toolMap) return name;
  if (target.toolMap[name]) return target.toolMap[name];
  const m = /^mcp__([A-Za-z0-9_-]+?)__([A-Za-z0-9_-]+)$/.exec(name);
  if (m && target.mcpFormat === 'server/tool') return `${m[1]}/${m[2]}`;
  throw new Error(`no mapping for tool "${name}" in target "${target.name}"`);
}

// One agent file: its tools in the tool's own names, and its text.
export function parseAgent(text, target, role) {
  const m = /^tools: (.*)$/m.exec(text);
  const raw = m ? (m[1].startsWith('[') ? [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]) : splitTools(m[1])) : [];
  return {
    role, text, tools: raw,
    has: (n) => raw.includes(ownTool(n, target)),
    mcp: raw.filter((t) => t.startsWith('mcp__') || (target.mcpFormat === 'server/tool' && t.includes('/'))),
    constraints: (/## Behavioral Constraints\n([\s\S]*?)(\n## |$)/.exec(text) ?? [])[1] ?? '',
  };
}

const CHECKS = {
  'tool-absent': (a, c) => c.tools.filter((t) => a.has(t)).map((t) => `has the ${t} tool`),
  'tool-present': (a, c) => c.tools.filter((t) => !a.has(t)).map((t) => `lacks the ${t} tool`),
  'tools-only': (a, c, ctx) => {
    const base = a.tools.filter((t) => !a.mcp.includes(t) && !t.startsWith('Agent(') && t !== 'agent');
    const want = [...new Set(c.tools.map((t) => ownTool(t, ctx.target)))];
    return base.length === want.length && want.every((t) => base.includes(t)) ? [] : [`tools are ${base.join(', ')}, expected ${want.join(', ')}`];
  },
  'no-wildcard': (a) => a.tools.filter((t) => /[*?]/.test(t)).map((t) => `tool "${t}" is a wildcard`),
  'text-present': (a, c) => c.text.filter((t) => !a.text.includes(t)).map((t) => `does not say "${t}"`),
  'text-absent': (a, c) => c.text.filter((t) => a.text.includes(t)).map((t) => `says "${t}"`),
  'bash-has-rule': (a) => (a.has('Bash') && !/\bBash\b/.test(a.constraints) ? ['has Bash but no behavioral constraint that mentions it'] : []),
  'only-agents-may-have': (a, c) => (a.has(c.tool) && !c.allowed.includes(a.role) ? [`has the ${c.tool} tool but is not one of ${c.allowed.join(', ')}`] : []),
  'mcp-write-needs-approval-rule': (a, c, ctx) => (a.mcp.some((t) => c.writeTools.some((w) => t.endsWith(`__${w}`) || t.endsWith(`/${w}`))) && !ctx.instructions.includes(c.rule) ? [`can write through a connector, and the project instructions do not say "${c.rule}"`] : []),
};

export const KNOWN_CHECKS = [...Object.keys(CHECKS), 'no-secrets', 'instructions-contain'];

function selectAgents(sel, roles, agents) {
  if (sel === 'all') return roles;
  if (Array.isArray(sel)) return sel;
  if (sel?.withTool) return roles.filter((r) => agents.has(r) && agents.get(r).has(sel.withTool));
  if (sel?.except) return roles.filter((r) => !sel.except.includes(r));
  throw new Error(`bad agents selector ${JSON.stringify(sel)}`);
}

// agents: Map role -> parsed agent. roles: every role name. files: Map path -> text, scanned for secrets.
// instructions: text of the project instructions, or null if there is none. skipMissing: a role that is not
// installed is skipped (a project may install only some agents) instead of failing.
// level: "build" checks the framework's own packages, "project" lets a contract say projectLevel "warn".
export function evaluate({ contracts, roles, agents, target, instructions, files, skipMissing = false, level = 'build' }) {
  const results = [];
  const levelOf = (c) => (level === 'project' && c.projectLevel === 'warn' ? 'warn' : 'error');
  const push = (c, agent, problems) => results.push({ id: c.id, agent, ok: problems.length === 0, problems, why: c.why, level: levelOf(c) });
  for (const c of contracts) {
    if (c.targets && !c.targets.includes(target.name)) continue;
    if (c.check === 'no-secrets') {
      const bad = [];
      for (const [path, text] of files) for (const [re, what] of SECRETS) if (re.test(text)) bad.push(`${path} contains ${what}`);
      push(c, '(files)', bad);
      continue;
    }
    if (c.check === 'instructions-contain') {
      push(c, '(project instructions)', instructions === null ? ['the project instructions file was not found'] : c.text.filter((t) => !instructions.includes(t)).map((t) => `the project instructions do not say "${t}"`));
      continue;
    }
    const fn = CHECKS[c.check];
    if (!fn) throw new Error(`contract ${c.id}: unknown check "${c.check}"`);
    for (const role of selectAgents(c.agents, roles, agents)) {
      if (!agents.has(role)) {
        if (!skipMissing) push(c, role, [`no such agent "${role}"`]);
        continue;
      }
      push(c, role, fn(agents.get(role), c, { target, instructions: instructions ?? '' }));
    }
  }
  return results;
}
