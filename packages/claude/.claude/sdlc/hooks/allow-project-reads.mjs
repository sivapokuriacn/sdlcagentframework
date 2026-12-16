#!/usr/bin/env node
// Generated hook. Reads the tool call as JSON on stdin. Exit 2 blocks the call and shows the message to Claude.
let raw = '';
for await (const c of process.stdin) raw += c;
let input = {};
try { input = JSON.parse(raw); } catch { process.exit(0); }
const tool = input.tool_name ?? '';
const args = input.tool_input ?? {};
const block = (why) => { console.error(why); process.exit(2); };

// Approves reads of files inside the project, so Claude Code does not ask before reading its own source and tests.
// Anything outside the project, or a secrets file, is left to the normal permission flow. Deny rules still win.
import { resolve, relative, isAbsolute } from 'node:path';
if (!['Read', 'Grep', 'Glob'].includes(tool)) process.exit(0);
const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
const base = resolve(input.cwd || root);
const target = args.file_path ?? args.path ?? '';
const full = target ? resolve(base, target) : base;
const rel = relative(root, full);
const SECRET = /(^|\/)(\.env(\.(?!(example|sample|template)$)[\w.-]+)?|id_(rsa|ed25519|ecdsa)|credentials(\.json)?|secrets)(\/|$)|\.(pem|p12|pfx|key)$/;
if (rel.startsWith('..') || isAbsolute(rel) || SECRET.test(rel)) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', permissionDecisionReason: 'inside the project' } }));
process.exit(0);
