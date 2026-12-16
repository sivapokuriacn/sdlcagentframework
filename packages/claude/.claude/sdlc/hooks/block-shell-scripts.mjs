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
const INTERP = '(?:python[0-9.]*|node|perl|ruby)';
const RULES = [
  [new RegExp('\\b' + INTERP + '\\b(?:\\s+-[A-Za-z]+)*\\s+-\\s*(?:<<|<|$|\\n)'), 'a script piped into an interpreter'],
  [new RegExp('\\b' + INTERP + '\\b[^\\n|;&]*<<-?\\s*[\'"]?\\w+'), 'a script written inline as a heredoc'],
  [/\b(?:python[0-9.]*)\s+(?:-[A-Za-z]+\s+)*-c\b/, 'python -c'],
  [/\b(?:node|ruby)\s+(?:-[A-Za-z]+\s+)*-e\b/, 'an inline -e script'],
  [/\bperl\s+(?:-[A-Za-z]+\s+)*-[A-Za-z]*[ep][A-Za-z]*\b/, 'an inline perl script'],
  [/\bsed\s+(?:-[A-Za-z]+\s+)*-i/, 'sed -i'],
];
for (const [re, what] of RULES) if (re.test(cmd)) block(`Blocked: ${what}. Do not read or edit files with a shell script. Read files and test results with the Read and Grep tools, change files with Edit and Write, and run a build or test by its own command (for example ./gradlew test or npm test).`);
process.exit(0);
