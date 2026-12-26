#!/usr/bin/env node
// Skillsinator inventory: lists the Claude skills installed on this machine.
// Looks in the user-level folder (~/.claude/skills, or skills in
// CLAUDE_CONFIG_DIR when that is set, as Claude Code does) and the current
// project's .claude/skills folder. Prints JSON so Claude can show it as a menu.
// Read-only: it never changes or deletes anything.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const roots = [
  { scope: "user", dir: join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "skills") },
  { scope: "project", dir: join(process.cwd(), ".claude", "skills") },
];

// Read the name and description from a SKILL.md's frontmatter.
function readFrontmatter(file) {
  const out = {};
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return out; // still listed, by its folder's name
  }
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return out;
  const lines = match[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^(name|description):\s*(.*)$/);
    if (!kv) continue;
    let value = kv[2].trim();
    if (/^[>|][+-]?$/.test(value)) {
      // The text is on the indented lines below.
      const parts = [];
      while (i + 1 < lines.length && /^(\s|$)/.test(lines[i + 1])) parts.push(lines[++i].trim());
      value = parts.filter(Boolean).join(" ");
    }
    out[kv[1]] = value.replace(/^["']|["']$/g, "").trim();
  }
  return out;
}

// Find SKILL.md files up to two folders deep (covers grouped folders like synced/).
function findSkills(dir, depth = 0, found = []) {
  if (depth > 2 || !existsSync(dir)) return found;
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return found;
  }
  for (const entry of entries) {
    // Hidden folders, such as .trash, hold deleted or internal copies.
    if (entry.startsWith(".")) continue;
    const full = join(dir, entry);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (!st.isDirectory()) continue;
    const skillFile = join(full, "SKILL.md");
    if (existsSync(skillFile)) found.push({ folder: full, file: skillFile });
    else findSkills(full, depth + 1, found);
  }
  return found;
}

const results = [];
for (const { scope, dir } of roots) {
  for (const { folder, file } of findSkills(dir)) {
    const fm = readFrontmatter(file);
    results.push({
      scope,
      name: fm.name || folder.split(/[\\/]/).pop(),
      description: fm.description || "(no description)",
      path: folder,
    });
  }
}

results.sort((a, b) => a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name));
console.log(JSON.stringify({ count: results.length, skills: results }, null, 2));
