#!/usr/bin/env node
// Generated hook. Reads the tool call as JSON on stdin. Exit 2 blocks the call and shows the message to Claude.
let raw = '';
for await (const c of process.stdin) raw += c;
let input = {};
try { input = JSON.parse(raw); } catch { process.exit(0); }
const tool = input.tool_name ?? '';
const args = input.tool_input ?? {};
const block = (why) => { console.error(why); process.exit(2); };

const PATH_RULES = [/(^|\/)\.env(\.(?!(example|sample|template)$)[\w.-]+)?$/, /(^|\/)id_(rsa|ed25519|ecdsa)$/, /\.(pem|p12|pfx|key)$/, /(^|\/)credentials(\.json)?$/];
const CONTENT_RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key id'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'a GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/, 'a GitHub token'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}\b/, 'an Anthropic API key'],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, 'a Slack token'],
];
const file = args.file_path ?? '';
if (file && PATH_RULES.some((r) => r.test(file))) block(`Blocked: ${file} looks like a secrets file. Put the value in an environment variable or the secret store and tell the user where.`);
const text = [args.content, args.new_string, args.command, ...((args.edits ?? []).map((e) => e.new_string))].filter((x) => typeof x === 'string').join('\n');
for (const [re, what] of CONTENT_RULES) if (re.test(text)) block(`Blocked: this ${tool} call contains ${what}. Do not write secrets into files or commands. Use an environment variable.`);
if (tool === 'Bash' && /\b(cat|less|more|head|tail|source|grep|rg)\b[^|;&]*\s\.?\/?([\w./-]*\/)?\.env(?!\.(example|sample|template)\b)(\.[\w-]+)?\b/.test(args.command ?? '')) block('Blocked: do not read .env files. Ask the user for the value to be set in the environment.');
process.exit(0);
