#!/usr/bin/env node
// Generated hook. Reads the tool call as JSON on stdin. Exit 2 blocks the call and shows the message to Claude.
let raw = '';
for await (const c of process.stdin) raw += c;
let input = {};
try { input = JSON.parse(raw); } catch { process.exit(0); }
const tool = input.tool_name ?? '';
const args = input.tool_input ?? {};
const block = (why) => { console.error(why); process.exit(2); };

if (tool !== 'Bash') process.exit(0);
const cmd = args.command ?? '';
const RULES = [
  [/\bgit\s+push\b[^\n;&|]*(--force\b|--force-with-lease\b|\s-f\b|\s\+[\w/:.-]+)/, 'force-pushing'],
  [/\bgit\s+push\b[^\n;&|]*\s(origin\s+)?(HEAD:)?(refs\/heads\/)?(main|master)\b/, 'pushing straight to main or master'],
  [/\bgit\s+(commit|push|merge|rebase)\b[^\n;&|]*--no-verify\b/, 'skipping hooks with --no-verify'],
  [/\bgit\s+reset\s+--hard\b/, 'git reset --hard'],
  [/\brm\s+-[a-zA-Z]*r[a-zA-Z]*f?[a-zA-Z]*\s+(\/|~|\$HOME)(\s|$)/, 'deleting the root or home folder'],
];
for (const [re, what] of RULES) if (re.test(cmd)) block(`Blocked: ${what}. Ask the user to run this themselves if it is really needed.`);
process.exit(0);
