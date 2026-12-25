// The commands and file names in SKILL.md and the README match what is here.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { test } from "node:test";
import { repo, script, skill } from "./helpers.mjs";

const skillText = readFileSync(join(skill, "SKILL.md"), "utf8");
const readme = readFileSync(join(repo, "README.md"), "utf8");

test("SKILL.md names every script, with the right program, and no others", () => {
  const named = [...skillText.matchAll(/(\w+)\s+<this-skill-folder>\/scripts\/([\w.-]+)/g)].map((m) => `${m[1]} ${m[2]}`);
  const real = readdirSync(join(skill, "scripts")).map((f) => `${f.endsWith(".sh") ? "sh" : "node"} ${f}`);
  assert.deepEqual([...new Set(named)].toSorted(), real.toSorted());
});

test("SKILL.md gives each script the arguments it asks for", () => {
  assert.match(skillText, /review\.sh <skill-folder>/);
  assert.match(readFileSync(script("review.sh"), "utf8"), /usage: review\.sh <skill-folder>/);
  assert.match(skillText, /audit\.mjs <owner>\/<repo> <name>/);
  assert.match(readFileSync(script("audit.mjs"), "utf8"), /usage: node audit\.mjs <owner>\/<repo> <skill-name>/);
});

test("the other files and placeholders SKILL.md names exist", () => {
  const assets = [...skillText.matchAll(/<this-skill-folder>\/(assets\/[\w.-]+)/g)].map((m) => m[1]);
  assert.deepEqual(assets, ["assets/picker.html"]);
  const picker = readFileSync(join(skill, assets[0]), "utf8");
  for (const p of new Set(skillText.match(/__[A-Z_]+__/g))) assert.ok(picker.includes(p), p);
});

test("SKILL.md asks the same address as the script, by the same rule", () => {
  const code = readFileSync(script("audit.mjs"), "utf8");
  assert.match(skillText, /https:\/\/skills\.sh\/api\/v1\/skills\/audit\//);
  assert.match(code, /https:\/\/skills\.sh\/api\/v1\/skills\/audit\//);
  assert.match(skillText.replace(/\s+/g, " "), /status is warn or fail, or its riskLevel is MEDIUM, HIGH or CRITICAL/);
  assert.match(code, /\["MEDIUM", "HIGH", "CRITICAL"\]/);
});

test("the README's install command names this skill", () => {
  const name = /^name: (.+)$/m.exec(skillText)[1];
  assert.equal(name, basename(skill));
  assert.ok(readme.includes(`npx skills add owencorpening/oat-skills --skill ${name} --agent claude-code -g`));
  assert.ok(readme.includes(`zip -r ${name}.zip ${name}`));
  for (const m of readme.matchAll(/\]\((?!https?:)([^)#]+)\)/g)) assert.ok(existsSync(join(repo, m[1])), m[1]);
});
