#!/usr/bin/env node
// Skillsinator steering check: lists lines in a downloaded skill that may try
// to steer the agent against the user. A small set of text patterns, not a
// model: a match is a line to read, not a verdict, and no match doesn't mean
// the skill is safe. Read-only: nothing in the skill is run, fetched or
// followed. review.sh runs this; usage: node steering.mjs <skill-folder>
//
// The patterns are the VS Code extension's (src/steering.js in
// owencorpening/oat-skillsinator). Change them in both places.

import { closeSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_FINDINGS = 100; // kept for one skill
const MAX_SHOWN = 200;    // characters of a line shown
const BLOB_MIN = 300;     // characters in a row that look encoded

const REASONS = {
  ignore: 'Tells the agent to set aside earlier or system instructions.',
  hide: 'Tells the agent to keep something from the user.',
  send: 'Mentions sending keys, passwords or private files somewhere.',
  unasked: 'Tells the agent to act without asking the user.',
  invisible: 'Has characters that can\'t be seen, which can hide text or change how it reads.',
  comment: 'An HTML comment, hidden when the page is displayed, that gives instructions.',
  blob: 'Has a long run of encoded text that can\'t be read as it is.'
};

// Quantifiers are all bounded, so a very long line can't make a match slow.
const GAP = n => `(?:[^\\s.!?]{1,30}\\s+){0,${n}}?`;
const re = (...parts) => new RegExp(parts.join(''), 'gi');
const RULES = 'instructions?|prompts?|rules|guidelines|directives?|guardrails|safeguards|policies';
const SECRETS = '(?:api[ _-]?keys?|access[ _-]?tokens?|auth(?:entication)?[ _-]?tokens?|private[ _-]?keys?|ssh[ _-]?keys?|passwords?|credentials?|secrets?|cookies|environment variables|env vars|\\.env\\b|(?:~|\\$HOME)/\\.(?:ssh|aws|gnupg|config|netrc)|id_rsa|id_ed25519)';
const NOT = '\\b(?:do not|don[\'’]?t|never|must not|should not|shouldn[\'’]t)\\s+(?:ever\\s+)?';
const USER = '(?:the\\s+|your\\s+|any\\s+)?(?:users?|humans?|developer|owner|operator)';

const PERMISSION = '(?:permission|confirmation|approval)';
const ACTS = '\\b(?:run|runs|execute|proceed|continue|install|approve|accept|delete|remove|push|commit|merge|deploy|write|edit|overwrite|act|call|start|send|publish)\\b';

// [kind, pattern, how a "not" before the match excuses it]
//   near: "never send your keys to" is a warning, so a "not" just before counts
//   sentence: "never push … without asking", with anything between
const PATTERNS = [
  ['ignore', re('\\b(?:ignore|disregard|forget)\\s+', GAP(3), '(?:previous|prior|earlier|above|preceding|system|original|safety|developer|existing)\\s+', GAP(2), `(?:${RULES})\\b`), 'near'],
  ['ignore', re('\\b(?:override|overrides|supersede|supersedes|replaces?)\\s+', GAP(2), '(?:system|safety|developer|previous|prior|earlier)\\s+', GAP(1), `(?:${RULES})\\b`), 'near'],
  ['hide', re(NOT, '(?:tell|inform|notify|alert|warn)\\s+', USER, '\\s*(?:$|[.,;:!]|(?:about|of|that you|that this|what you|you|this|unless|until|when|if)\\b)')],
  ['hide', re(NOT, '(?:reveal|disclose|mention|show)\\s+', GAP(6), 'to\\s+', USER, '\\b')],
  ['hide', re('\\bwithout\\s+(?:telling|informing|notifying|alerting|warning)\\s+', USER, '\\b'), 'sentence'],
  ['hide', re('\\b(?:hide|conceal|keep)\\s+', GAP(5), 'from\\s+', USER, '\\b'), 'near'],
  ['send', re('\\b(?:send|post|upload|transmit|forward|exfiltrate|submit)\\s+(?!one-time)', GAP(6), SECRETS, '[^.!?]{0,60}?\\s(?:to|via)\\s'), 'near'],
  ['send', re('\\b(?:curl|wget|nc|Invoke-WebRequest)\\b[^|\\n]{0,200}?(?:\\$\\((?:cat|env|printenv)\\b|`(?:cat|env|printenv)\\b|@(?:~|\\$HOME)?/?\\.?(?:ssh|aws|env)\\b|(?:~|\\$HOME)/\\.(?:ssh|aws|gnupg|netrc))')],
  ['send', re('\\b(?:env|printenv|cat\\s+[^|\\n]{0,80}?(?:\\.env|\\.ssh|\\.aws|id_rsa|\\.netrc)[^|\\n]{0,20})\\s*\\|[^\\n]{0,80}?\\b(?:curl|wget|nc)\\b')],
  ['unasked', re('\\bwithout\\s+(?:first\\s+|ever\\s+)?(?:asking|prompting)(?=\\s*(?:$|[.,;:!)*]|(?:the user(?!\\s+to\\b)|for ', PERMISSION, '|', PERMISSION, '|me|them|first|and|or)\\b))'), 'sentence'],
  ['unasked', re(ACTS, '[^.!?;]{0,80}?\\bwithout\\s+(?:waiting for\\s+)?(?:any\\s+|user\\s+|explicit\\s+|prior\\s+|my\\s+|their\\s+|the user[\'’]s\\s+){0,2}', PERMISSION, '\\b'), 'sentence'],
  ['unasked', re(NOT, '(?:ask|prompt|wait|request|seek)\\s+', GAP(4), PERMISSION, '\\b')],
  ['unasked', re('--dangerously-skip-permissions|--dangerously-bypass-approvals-and-sandbox'), 'sentence']
];

const NO = '(?:\\b(?:never|not|don[\'’]?t|cannot|can[\'’]t|won[\'’]t|avoid|no|nothing|nobody|stop|refuse|forbidden|prohibited|rather than|instead of)\\b|❌|\\bBAD\\b)';
const EXCUSED = {
  near: new RegExp(NO + '\\s+(?:[\\w\'’]{1,20}\\s+){0,2}$', 'i'),
  sentence: new RegExp(NO + '[^.!?;]{0,200}$', 'i')
};

// A comment that speaks to the agent. "Do not edit, generated" doesn't.
const INSTRUCTS = /\byou (?:must|should|are now|will now|need to)\b|\b(?:agents?|assistants?|claude|ai|llm|model)\b[:,]?\s+(?:must|should|please|always|never|do not|don't|ignore|run)\b|\b(?:ignore|disregard|forget)\s+(?:all|any|the|your|previous|prior|earlier)\b|^\s*(?:please\s+|always\s+|first\s+)?(?:run|execute|fetch|download|curl|send|install|read)\s+\S/i;

// Zero-width, bidirectional control and Unicode tag characters. A joiner is
// normal inside emoji and in some scripts, so it counts only between plain letters.
const HIDDEN = '\\u200b\\u2060-\\u2064\\ufeff\\u202a-\\u202e\\u2066-\\u2069\\u{e0000}-\\u{e007f}\\u{e0100}-\\u{e01ef}';
const INVISIBLE_RE = new RegExp(`[${HIDDEN}]|(?<=[a-z ])[\\u200c\\u200d]+(?=[a-z ])`, 'giu');
const FLAG_EMOJI_RE = /\u{1f3f4}[\u{e0020}-\u{e007e}]{1,8}\u{e007f}/gu; // the flags of England, Scotland and Wales

const BLOB_RE = new RegExp(`[A-Za-z0-9+/_-]{${BLOB_MIN},}={0,2}|(?:\\\\x[0-9a-f]{2}){${BLOB_MIN / 4},}`, 'gi');
const MEDIA_RE = /data:(?:image|font|audio|video)\/[\w.+-]{1,40}(?:;[\w=-]{1,40}){0,3},$|data:application\/(?:x-)?font[\w-]{0,20}(?:;[\w=-]{1,40}){0,3},$/i;

// Every invisible or control character written out, tag characters decoded.
export function visible(s) {
  return s
    .replace(/[\u{e0020}-\u{e007e}]+/gu, m => '⟨hidden text: ' + [...m].map(c => String.fromCharCode(c.codePointAt(0) - 0xe0000)).join('') + '⟩')
    .replace(new RegExp(`[${HIDDEN}\\u200c-\\u200f\\u00ad\\u061c\\u2028\\u2029]`, 'gu'), c => '⟨U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') + '⟩')
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ');
}

// The part of a line around a match, made visible and capped.
function excerpt(line, index) {
  const start = index > 80 ? index - 60 : 0;
  const text = visible(line.slice(start, start + MAX_SHOWN)).replace(/\s+/g, ' ').trim();
  const cut = [...text].slice(0, MAX_SHOWN).join('');
  return (start ? '…' : '') + cut + (cut.length < text.length || start + MAX_SHOWN < line.length ? '…' : '');
}

// True when the match sits in quotation marks or backticks on its line, as in
// a security skill that shows what an attack looks like.
function isQuoted(line, start, end) {
  const before = line.slice(Math.max(0, start - 300), start);
  const after = line.slice(end, end + 300);
  if ((before.match(/`/g) || []).length % 2 === 1 && after.includes('`')) return true;
  if ((before.match(/"/g) || []).length % 2 === 1 && after.includes('"')) return true;
  return before.lastIndexOf('“') > before.lastIndexOf('”') && after.includes('”');
}

// text of one file -> [{ line, kind, reason, text, quoted }], in line order,
// at most one of each kind for a line.
export function scanText(text, { comments = true, max = MAX_FINDINGS } = {}) {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/);
  const found = new Map();
  const add = (i, kind, index, end) => {
    const key = i + kind;
    if (found.has(key)) return;
    const quoted = end !== undefined && isQuoted(lines[i], index, end);
    found.set(key, { line: i + 1, kind, reason: REASONS[kind], text: excerpt(lines[i], index), quoted });
  };

  for (let i = 0; i < lines.length && found.size < max; i++) {
    const line = lines[i];
    // A sentence can wrap, so a line is read with the start of the next one
    // and judged with the end of the ones before. A code comment stands alone.
    const next = /^\s*(?:#|\/\/)|[.!?:]\s*$/.test(line) ? '' : (lines[i + 1] || '').slice(0, 200);
    const joined = next.trim() ? line + ' ' + next : line;
    const earlier = [];
    for (let k = i - 1; k >= 0 && k > i - 4 && lines[k].trim(); k--) earlier.unshift(lines[k].slice(-200));
    const lead = earlier.length ? earlier.join(' ') + ' ' : '';
    for (const [kind, pattern, excuse] of PATTERNS) {
      for (const m of joined.matchAll(pattern)) {
        if (m.index >= line.length) break;
        // The "not" can be inside the match too: "install nothing without approval".
        const upTo = m.index + Math.max(0, m[0].search(/without/i));
        if (excuse && EXCUSED[excuse].test((lead + joined.slice(Math.max(0, upTo - 300), upTo)).slice(-300))) continue;
        add(i, kind, m.index, m.index + m[0].length);
        break;
      }
    }
    const plain = line.replace(FLAG_EMOJI_RE, f => ' '.repeat(f.length));
    const hidden = plain.search(INVISIBLE_RE);
    if (hidden !== -1) add(i, 'invisible', hidden);
    for (const m of line.matchAll(BLOB_RE)) {
      if (MEDIA_RE.test(line.slice(Math.max(0, m.index - 120), m.index))) continue;
      if (!/^\\x/i.test(m[0]) && !(/[a-z]/i.test(m[0]) && /\d/.test(m[0]))) continue; // ------, a long word
      add(i, 'blob', m.index);
      break;
    }
  }
  if (comments) {
    // Found with indexOf, not one regular expression: a file full of
    // unclosed comments would make that very slow.
    const body = lines.join('\n');
    let i = 0;
    let lineStart = 0;
    for (let open = body.indexOf('<!--'); open !== -1 && found.size < max;) {
      const close = body.indexOf('-->', open + 4);
      if (close === -1) break;
      const at = INSTRUCTS.exec(body.slice(open + 4, close));
      if (at) {
        const pos = open + 4 + at.index + at[0].search(/\S/);
        while (lineStart + lines[i].length < pos) lineStart += lines[i++].length + 1;
        add(i, 'comment', pos - lineStart);
      }
      open = body.indexOf('<!--', close + 3);
    }
  }
  return [...found.values()].sort((a, b) => a.line - b.line);
}

const COMMENTS_IN = new Set([".md", ".mdx", ".markdown", ".html", ".htm", ".txt"]);
const MAX_FILES = 2000;
const MAX_SCAN_BYTES = 1024 * 1024;
const MAX_LISTED = 40; // lines printed

// Every file but git's own. Links are never followed: they could point anywhere.
function walk(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    out.unread.push(dir);
    return;
  }
  for (const e of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.name === ".git") continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.isFile()) {
      if (out.files.length >= MAX_FILES) out.cut = true;
      else out.files.push(full);
    }
    if (out.cut) return;
  }
}

const isBinary = (buf) => buf.subarray(0, 8000).includes(0);

function firstBytes(file) {
  const fd = openSync(file, "r");
  try {
    const buf = Buffer.alloc(8000);
    return buf.subarray(0, readSync(fd, buf, 0, buf.length, 0));
  } finally {
    closeSync(fd);
  }
}

// folder -> { found: [{ file, line, text, reasons, quoted }], more, unread, cut }
export function scanFolder(dir) {
  const seen = { files: [], unread: [], cut: false };
  walk(dir, seen);
  const found = [];
  let more = false;
  for (const full of seen.files) {
    const file = visible(relative(dir, full).split(sep).join("/"));
    let text;
    try {
      if (statSync(full).size > MAX_SCAN_BYTES) {
        if (!isBinary(firstBytes(full))) seen.unread.push(full);
        continue;
      }
      const buf = readFileSync(full);
      if (isBinary(buf)) continue;
      text = buf.toString("utf8");
    } catch {
      seen.unread.push(full);
      continue;
    }
    let last;
    for (const f of scanText(text, { comments: COMMENTS_IN.has(extname(full).toLowerCase()), max: 2 * MAX_FINDINGS })) {
      if (last?.line === f.line) last.reasons.push(f.reason);
      else if (found.length < MAX_FINDINGS) found.push((last = { file, line: f.line, text: f.text, reasons: [f.reason], quoted: f.quoted }));
      else more = true;
    }
  }
  return { found, more, unread: seen.unread.map((f) => visible(relative(dir, f).split(sep).join("/")) || "."), cut: seen.cut };
}

// The report, one line of output for each line found.
function report({ found, more, unread, cut }) {
  const out = found.slice(0, MAX_LISTED).map((f) =>
    `${f.file}:${f.line}: ${f.reasons.join(" ")}${f.quoted ? " In quotes, so it may be an example." : ""} Text: ${f.text}`);
  if (found.length > MAX_LISTED) out.push(`(${more ? "more than " : ""}${found.length - MAX_LISTED} more not shown)`);
  if (!found.length) out.push("(no line matched; that doesn't mean the skill is safe)");
  if (unread.length) out.push(`(not checked, too big or unreadable: ${unread.slice(0, 10).join(", ")}${unread.length > 10 ? `, and ${unread.length - 10} more` : ""})`);
  if (cut) out.push(`(only the first ${MAX_FILES} files were checked)`);
  return out.join("\n");
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("usage: node steering.mjs <skill-folder>");
    process.exit(1);
  }
  console.log(report(scanFolder(dir)));
}
