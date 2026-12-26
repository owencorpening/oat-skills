import assert from "node:assert/strict";
import { chmodSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { run, script, skillMd, tempDir, write } from "./helpers.mjs";

const isRoot = process.getuid?.() === 0; // root may read everything

function setup(t) {
  const dir = tempDir(t);
  const home = join(dir, "home");
  const project = join(dir, "project");
  mkdirSync(home);
  mkdirSync(project);
  return {
    dir, home, project,
    user: join(home, ".claude", "skills"),
    own: join(project, ".claude", "skills"),
    list(env) {
      const r = run(process.execPath, [script("inventory.mjs")], { home, cwd: project, env });
      assert.equal(r.status, 0, r.stderr);
      const out = JSON.parse(r.stdout);
      assert.equal(out.count, out.skills.length);
      return out.skills;
    },
  };
}
const names = (skills) => skills.map((s) => s.name);

test("no skills folder, and an empty one", (t) => {
  const s = setup(t);
  assert.deepEqual(s.list(), []);
  mkdirSync(s.user, { recursive: true });
  assert.deepEqual(s.list(), []);
});

test("name, description, scope and path, sorted by scope and name", (t) => {
  const s = setup(t);
  write(join(s.user, "zeta", "SKILL.md"), skillMd("zeta", '"Quoted: text"'));
  write(join(s.user, "alpha", "SKILL.md"), skillMd("alpha").replaceAll("\n", "\r\n"));
  write(join(s.own, "beta", "SKILL.md"), skillMd("beta"));
  assert.deepEqual(s.list(), [
    { scope: "project", name: "beta", description: "Made up.", path: join(s.own, "beta") },
    { scope: "user", name: "alpha", description: "Made up.", path: join(s.user, "alpha") },
    { scope: "user", name: "zeta", description: "Quoted: text", path: join(s.user, "zeta") },
  ]);
});

test("CLAUDE_CONFIG_DIR is used instead of ~/.claude when it is set", (t) => {
  const s = setup(t);
  const other = join(s.dir, "other config");
  write(join(s.user, "usual", "SKILL.md"), skillMd("usual"));
  write(join(s.own, "here", "SKILL.md"), skillMd("here"));
  write(join(other, "skills", "moved", "SKILL.md"), skillMd("moved"));
  assert.deepEqual(names(s.list({ CLAUDE_CONFIG_DIR: other })), ["here", "moved"]);
  assert.deepEqual(names(s.list({ CLAUDE_CONFIG_DIR: "" })), ["here", "usual"]);
});

test("broken frontmatter: the folder's name stands in", (t) => {
  const s = setup(t);
  write(join(s.user, "none", "SKILL.md"), "Just text.\n");
  write(join(s.user, "empty", "SKILL.md"), "");
  write(join(s.user, "unclosed", "SKILL.md"), "---\nname: other\ndescription: never ends\n");
  write(join(s.user, "nameless", "SKILL.md"), "---\nname:\nfoo\n---\n");
  const skills = s.list();
  assert.deepEqual(names(skills), ["empty", "nameless", "none", "unclosed"]);
  for (const k of skills) assert.equal(k.description, "(no description)");
});

test("a description over several lines", (t) => {
  const s = setup(t);
  write(join(s.user, "folded", "SKILL.md"), "---\nname: folded\ndescription: >\n  First line,\n  second line.\nlicense: MIT\n---\n");
  write(join(s.user, "kept", "SKILL.md"), "---\nname: kept\ndescription: |-\n  First line,\n  second line.\n---\n");
  for (const k of s.list()) assert.equal(k.description, "First line, second line.", k.name);
});

test("skills in a group folder are found; hidden folders are not", (t) => {
  const s = setup(t);
  write(join(s.user, "synced", "inner", "SKILL.md"), skillMd("inner"));
  write(join(s.user, ".trash", "old", "SKILL.md"), skillMd("old"));
  write(join(s.user, "a", "b", "c", "deep", "SKILL.md"), skillMd("too-deep"));
  write(join(s.user, "README.md"), "not a skill");
  assert.deepEqual(names(s.list()), ["inner"]);
});

test("a link to a folder is followed, a dead link is skipped", (t) => {
  const s = setup(t);
  write(join(s.dir, "elsewhere", "SKILL.md"), skillMd("linked"));
  mkdirSync(s.user, { recursive: true });
  symlinkSync(join(s.dir, "elsewhere"), join(s.user, "link"));
  symlinkSync(join(s.dir, "gone"), join(s.user, "dead"));
  symlinkSync(s.user, join(s.user, "loop"));
  const linked = s.list().filter((k) => k.path === join(s.user, "link"));
  assert.deepEqual(names(linked), ["linked"]);
});

test("a folder it may not read is passed over", { skip: isRoot }, (t) => {
  const s = setup(t);
  write(join(s.user, "good", "SKILL.md"), skillMd("good"));
  write(join(s.user, "locked", "inner", "SKILL.md"), skillMd("inner"));
  chmodSync(join(s.user, "locked"), 0o000);
  assert.deepEqual(names(s.list()), ["good"]);
});

test("a SKILL.md it can't read doesn't lose the rest of the list", { skip: isRoot }, (t) => {
  const s = setup(t);
  write(join(s.user, "good", "SKILL.md"), skillMd("good"));
  chmodSync(write(join(s.user, "private", "SKILL.md"), skillMd("private")), 0o000);
  mkdirSync(join(s.user, "odd", "SKILL.md"), { recursive: true });
  const skills = s.list();
  assert.deepEqual(names(skills), ["good", "odd", "private"]);
  assert.equal(skills[2].description, "(no description)");
});

test("the same skill for all projects and for this one is listed twice", (t) => {
  const s = setup(t);
  write(join(s.user, "both", "SKILL.md"), skillMd("both", "Everywhere."));
  write(join(s.own, "both", "SKILL.md"), skillMd("both", "Here."));
  assert.deepEqual(s.list().map((k) => [k.scope, k.description]), [["project", "Here."], ["user", "Everywhere."]]);
});
