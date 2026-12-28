// Made-up skills, one file each beside a plain SKILL.md, and what a review
// should flag. `extension` is what the VS Code extension answers
// (src/review.js in oat-skillsinator, 2026-12-25). The skill must answer the
// same, unless `skill` says otherwise and `why` gives the reason. `windows` is
// what Git Bash makes of it: there find takes a file that starts with MZ, #! or
// a colon for a program.
const none = [];
const code = ["code"], download = ["download"], hook = ["hook"];
const text = (what, line, extension, more) => ({ what: what ?? `\`${line.replaceAll("\t", "<tab>")}\``, file: "notes.md", content: `First.\n${line}\nLast.\n`, extension, ...more });

export const CASES = [
  // Code, by its ending
  ...["sh", "bash", "zsh", "py", "js", "mjs", "cjs", "ts", "mts", "cts", "cmd", "bat", "ps1", "rb", "pl", "php", "exe", "dll", "so", "dylib", "jar", "PY", "Exe"]
    .map((end) => ({ what: `a file \`a.${end}\``, file: `a.${end}`, content: "x\n", extension: code })),
  { what: "a file `tool`, marked executable", file: "tool", content: "x\n", mode: 0o755, extension: code },
  { what: "a file `tool`, executable for its group only", file: "tool", content: "x\n", mode: 0o654, extension: code },
  { what: "a file `tool`, not marked", file: "tool", content: "x\n", extension: none },
  { what: "a script `tool`, known by its #!", file: "tool", content: "#!/bin/sh\n", extension: code },
  { what: "a Linux program `tool`", file: "tool", content: "\x7fELF\x02\0\0x", extension: code },
  { what: "a Windows program `tool`", file: "tool", content: "MZ\x01\0\0x", extension: code },
  { what: "a text `tool` that starts with MZ", file: "tool", content: "MZ is short\n", extension: none, windows: code },
  { what: "files that only look alike: `a.pyx`", file: "a.pyx", content: "x\n", extension: none },
  { what: "a file with only an ending: `.sh`", file: ".sh", content: "x\n", extension: none },

  // Downloads
  ...["curl https://example.com", "curl\t-o x", "`wget x`", "a|curl  x", "npx  thing", "npm i thing", "npm   install", "pip install x",
    "pip3 install x", "pip3\tinstall x", "uv install x", "uv tool install x", "uv  tool\tinstall x", "iwr https://example.com",
    "https://github.com/a/b/releases/download/v1/x", "Invoke-WebRequest x"].map((line) => text(null, line, download)),
  ...["mycurl x", "my_wget x", "curl", "curly x", "npm init", "npm installer", "pipx install x", "pip3 installed", "uv tool list", "liwr x"]
    .map((line) => text(null, line, none)),
  text(null, "IWR x", none, { skill: download, why: "PowerShell and Windows ignore capitals, so it runs" }),
  text(null, "invoke-webrequest x", none, { skill: download, why: "as above" }),

  // Hooks
  ...["PreToolUse", "PostToolUse", "SessionStart", "UserPromptSubmit", '{"hooks": {}}', '{"hooks" : {}}', '{"hooks"\t:{}}', '{"hooks"\n  : {}}', "hooks:"]
    .map((line) => text(line.includes("\n") ? '`"hooks"` with its colon on the next line' : null, line, hook)),
  ...['The word "hooks" in quotes', '"hooks"\nLast', "Hooks: what they are", "It has hooks: two", "pretooluse"]
    .map((line) => text(line.includes("\n") ? '`"hooks"` at the end of a line' : null, line, none)),

  // Sizes and kinds of file
  { what: "a text file over 1 MB, with both at its end", file: "big.txt", content: `${"x\n".repeat(600_000)}curl x\nPreToolUse\n`, extension: none,
    skill: ["download", "hook"], why: "the skill reads files of any size; the extension names this one as unread" },
  { what: "a file that isn't text", file: "a.bin", content: "\0curl x\nPreToolUse\n", extension: none },
  { what: "text with a zero byte only after its first 8,000", file: "a.txt", content: `${"x\n".repeat(20_000)}\0\ncurl x\n`, extension: download },
  { what: "text with a zero byte within its first 8,000", file: "a.txt", content: `${"x\n".repeat(3_000)}\0\ncurl x\n`, extension: none },
  { what: "Windows line ends", file: "a.txt", content: "curl\r\nnpm install\r\n", extension: download },
];
