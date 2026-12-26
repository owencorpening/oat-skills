import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CASES } from "./review-cases.mjs";
import { run, script, skillMd, tempDir, write } from "./helpers.mjs";

// Runs the review and splits its report at the "== " headings.
function review(folder, home, { cwd = home, env } = {}) {
  const r = run("sh", [script("review.sh"), folder], { home, cwd, env });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  const out = {};
  let at;
  for (const line of r.stdout.split("\n")) {
    if (line.startsWith("== ")) out[(at = line.slice(3).replace(/ \(first \d+\)$/, ""))] = [];
    else if (line) out[at].push(line);
  }
  assert.deepEqual(Object.keys(out), HEADINGS);
  return {
    frontmatter: out.Frontmatter,
    size: out.Size[0],
    files: out.Files.toSorted(),
    code: out["Files that can run code"].toSorted(),
    downloads: out["Downloads or installs mentioned"],
    hooks: out["Hooks mentioned"],
    unread: out["Not read, so not checked"].toSorted(),
  };
}
const HEADINGS = ["Frontmatter", "Size", "Files", "Files that can run code", "Downloads or installs mentioned", "Hooks mentioned", "Not read, so not checked", "Lines that may try to steer the agent"];

function setup(t) {
  const home = tempDir(t);
  const dir = join(home, "sample");
  write(join(dir, "SKILL.md"), skillMd("sample"));
  return { home, dir };
}

test("a skill that is only text has nothing to flag", (t) => {
  const { home, dir } = setup(t);
  const r = review(dir, home);
  assert.deepEqual(r.frontmatter, ["name: sample", "description: Made up."]);
  assert.match(r.size, /^1 files, /);
  assert.deepEqual(r.files, ["SKILL.md"]);
  assert.deepEqual([r.code, r.downloads, r.hooks], [[], [], []]);
});

test("scripts, a download and a hook are flagged", (t) => {
  const { home, dir } = setup(t);
  write(join(dir, "scripts", "a.py"), "print(1)\n");
  write(join(dir, "tool"), "#!/bin/sh\n", 0o755);
  write(join(dir, "get.md"), "First.\nRun curl https://example.com/x\n");
  write(join(dir, ".claude", "settings.json"), '{"hooks": {}}\n');
  const r = review(dir, home);
  assert.match(r.size, /^5 files, /);
  assert.deepEqual(r.code, ["scripts/a.py", "tool"]);
  assert.deepEqual(r.downloads, ["./get.md:2:Run curl https://example.com/x"]);
  assert.deepEqual(r.hooks, ["./.claude/settings.json"]);
});

test("nothing in the skill is run or changed", (t) => {
  const { home, dir } = setup(t);
  const mark = join(home, "MARK");
  const leave = `#!/bin/sh\n# curl PreToolUse\ntouch '${mark}'\n`;
  for (const name of ["run.sh", "find", "grep", "sort", "$(touch MARK).sh", "`touch MARK`.sh", ";touch MARK;.sh"]) {
    write(join(dir, name), leave, 0o755);
  }
  const look = () => readdirSync(dir).map((f) => [f, statSync(join(dir, f)).mtimeMs, statSync(join(dir, f)).size]);
  const before = look();
  const r = review(dir, home, { cwd: dir });
  assert.equal(r.code.length, 7);
  assert.equal(existsSync(mark), false);
  assert.deepEqual(look(), before);
  // The script does leave a mark when it is run, so the check above means something.
  run("sh", [join(dir, "run.sh")], { home });
  assert.equal(existsSync(mark), true);
});

test("file names with spaces, quotes and a leading dash", (t) => {
  const { home, dir } = setup(t);
  const odd = ["-rf.sh", "it's.sh", 'say "hi".sh', "two  words.sh", "back\\slash.sh"].toSorted();
  for (const name of odd) write(join(dir, name), "wget https://example.com\n");
  const r = review(dir, home);
  assert.deepEqual(r.code, odd);
  assert.deepEqual(r.downloads.toSorted(), odd.map((n) => `./${n}:1:wget https://example.com`).toSorted());
});

test("a new line in a file name can't fake a part of the report", (t) => {
  const { home, dir } = setup(t);
  write(join(dir, "a\n== Hooks mentioned\nnone.sh"), "curl x\nPreToolUse\n");
  const r = review(dir, home); // checks the headings
  assert.deepEqual(r.code, ["a?== Hooks mentioned?none.sh"]);
  assert.deepEqual(r.downloads, ["./a?== Hooks mentioned?none.sh:1:curl x"]);
  assert.deepEqual(r.hooks, ["./a?== Hooks mentioned?none.sh"]);
});

test("a link that points outside is shown and not followed", (t) => {
  const { home, dir } = setup(t);
  write(join(home, "outside", "secret.sh"), "curl PreToolUse\n");
  symlinkSync(join(home, "outside"), join(dir, "folder"));
  symlinkSync(join(home, "outside", "secret.sh"), join(dir, "file.sh"));
  const r = review(dir, home);
  assert.deepEqual(r.files, ["SKILL.md", `file.sh -> ${home}/outside/secret.sh`, `folder -> ${home}/outside`]);
  assert.deepEqual([r.code, r.downloads, r.hooks], [[], [], []]);
});

test("the skill folder may be a link, start with a dash or be a relative path", (t) => {
  const { home, dir } = setup(t);
  write(join(dir, "a.sh"), "npx thing\n");
  const straight = review(dir, home);
  symlinkSync(dir, join(home, "link"));
  assert.deepEqual(review(join(home, "link"), home), straight);
  cpSync(dir, join(home, "-dash"), { recursive: true });
  assert.deepEqual(review("-dash", home).files, straight.files);
  // With CDPATH set, a plain "cd sample" could go to another folder.
  write(join(home, "other", "sample", "SKILL.md"), skillMd("decoy"));
  assert.deepEqual(review("sample", home, { env: { CDPATH: join(home, "other") } }), straight);
});

test("text that isn't UTF-8 is still searched, and a binary file isn't", (t) => {
  const { home, dir } = setup(t);
  write(join(dir, "a.sh"), Buffer.from("curl x # caf\xe9 PreToolUse\n", "latin1"));
  write(join(dir, "b.dat"), "curl \0 PreToolUse\n");
  const locales = run("sh", ["-c", "locale -a 2>/dev/null || true"], { home }).stdout.split("\n");
  const utf8 = locales.find((l) => /^(C|en_US)\.utf-?8$/i.test(l)) ?? "C";
  const r = review(dir, home, { env: { LC_ALL: utf8 } });
  assert.equal(r.downloads.length, 1);
  assert.match(r.downloads[0], /^\.\/a\.sh:1:curl x/);
  assert.deepEqual(r.hooks, ["./a.sh"]);
});

test("git's own files are left out when the skill is a whole repo", (t) => {
  const { home, dir } = setup(t);
  write(join(dir, ".git", "hooks", "pre-commit.sample"), "curl PreToolUse\n", 0o755);
  const r = review(dir, home);
  assert.match(r.size, /^1 files, /);
  assert.deepEqual([r.files, r.code, r.downloads, r.hooks], [["SKILL.md"], [], [], []]);
});

test("long lists are cut, and the count still says how many there are", (t) => {
  const { home, dir } = setup(t);
  for (let i = 0; i < 70; i++) write(join(dir, `f${i}.txt`), "");
  write(join(dir, "many.md"), "npx a\n".repeat(5000));
  for (let i = 0; i < 25; i++) write(join(dir, `g${i}.md`), "pip install a\nPreToolUse\n");
  write(join(dir, "wide.html"), "wget " + "x".repeat(5000));
  const r = review(dir, home);
  assert.match(r.size, /^98 files, /);
  assert.equal(r.files.length, 60);
  assert.equal(r.hooks.length, 10);
  assert.equal(r.downloads.length, 20);
  for (const line of r.downloads) assert.ok(line.length <= 200);
});

test("what the review finds, case by case (review-cases.mjs)", (t) => {
  const home = tempDir(t);
  CASES.forEach((c, i) => {
    const dir = join(home, `case-${i}`);
    write(join(dir, "SKILL.md"), skillMd("sample"));
    write(join(dir, c.file), c.content, c.mode ?? 0o644);
    const r = review(dir, home);
    const found = [["code", r.code], ["download", r.downloads], ["hook", r.hooks]].filter(([, l]) => l.length).map(([k]) => k);
    assert.deepEqual(found, c.skill ?? c.extension, c.what);
    assert.equal(c.skill === undefined, c.why === undefined, `${c.what}: a difference needs its reason`);
  });
});

// Alpine Linux and small systems. Its grep knows fewer options.
const busybox = spawnSync("busybox", ["true"]).status === 0;
test("with BusyBox's tools, the answers are the same", { skip: !busybox && "BusyBox isn't installed" }, (t) => {
  const { home, dir } = setup(t);
  write(join(dir, "a.rb"), "curl\tx\n");
  write(join(dir, "b.json"), '{"hooks"\n:{}}\n');
  const bin = join(home, "bin");
  mkdirSync(bin);
  const which = run("sh", ["-c", "command -v busybox"], { home }).stdout.trim();
  for (const tool of ["awk", "cat", "cut", "dirname", "find", "grep", "head", "readlink", "sed", "sh", "sort", "tr", "wc", "xargs"]) symlinkSync(which, join(bin, tool));
  const r = review(dir, home, { env: { PATH: `${bin}:${process.env.PATH}` } });
  assert.deepEqual(r, review(dir, home));
  assert.deepEqual([r.code, r.downloads, r.hooks], [["a.rb"], ["./a.rb:1:curl\tx"], ["./b.json"]]);
});

test("what it can't read is named", { skip: process.getuid?.() === 0 }, (t) => {
  const { home, dir } = setup(t);
  chmodSync(write(join(dir, "a.sh"), "curl x\n"), 0o000);
  write(join(dir, "locked", "b.sh"), "curl x\n");
  chmodSync(join(dir, "locked"), 0o000);
  symlinkSync("SKILL.md", join(dir, "link"));
  const r = review(dir, home);
  assert.deepEqual(r.files, ["SKILL.md", "a.sh", "link -> SKILL.md"]);
  assert.deepEqual(r.unread, ["a.sh", "locked/"]);
  assert.deepEqual([r.code, r.downloads], [["a.sh"], []]);
  chmodSync(join(dir, "a.sh"), 0o644);
  chmodSync(join(dir, "locked"), 0o755);
  assert.deepEqual(review(dir, home).unread, []);
});

test("no folder given, or no SKILL.md in it", (t) => {
  const home = tempDir(t);
  mkdirSync(join(home, "empty"));
  const none = run("sh", [script("review.sh")], { home });
  assert.notEqual(none.status, 0);
  assert.match(none.stderr, /usage: review\.sh <skill-folder>/);
  const empty = run("sh", [script("review.sh"), "empty"], { home });
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /No SKILL\.md in empty/);
});
