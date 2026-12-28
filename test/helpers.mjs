// Shared by the tests: temporary folders and running a script with HOME set to
// one of them, so no test can reach the real skills on this computer.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const windows = process.platform === "win32";
export const repo = dirname(dirname(fileURLToPath(import.meta.url)));
export const skill = join(repo, "skills", "skillsinator");
export const script = (name) => join(skill, "scripts", name);

export function tempDir(t) {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "oat-skills-test-")));
  t.after(() => {
    // some tests lock a folder
    if (windows) spawnSync("icacls", [dir, "/reset", "/t", "/c", "/q"]);
    else spawnSync("chmod", ["-R", "u+rwX", dir]);
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
  return dir;
}

export function write(file, content, mode) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content, mode === undefined ? undefined : { mode });
  return file;
}

// A link to a file or folder. Making one on Windows takes rights that most
// people don't have, except for a junction to a folder. False: not allowed.
export function link(target, path) {
  let folder = false;
  try { folder = statSync(target).isDirectory(); } catch { /* a dead link */ }
  try {
    symlinkSync(target, path, folder && windows ? "junction" : undefined);
    return true;
  } catch (e) {
    if (windows && e.code === "EPERM") return false;
    throw e;
  }
}

// Nobody may read this file or folder, until unlock.
export function lock(path) {
  if (windows) icacls(path, "/deny", "*S-1-1-0:(R)");
  else chmodSync(path, 0o000);
  return path;
}
export function unlock(path, mode) {
  if (windows) icacls(path, "/remove:d", "*S-1-1-0");
  else chmodSync(path, mode);
}
function icacls(...args) {
  const r = spawnSync("icacls", args, { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`icacls: ${r.error ?? r.stdout + r.stderr}`);
}
// Root may read everything, so locking does nothing. The same goes for an
// administrator on Windows in Git Bash and what it starts.
const reads = (read) => {
  const dir = mkdtempSync(join(tmpdir(), "oat-skills-test-"));
  try {
    return read(lock(write(join(dir, "x"), "x"))) && "this user may read everything";
  } catch (e) {
    if (!["EACCES", "EPERM"].includes(e.code)) throw e;
    return false;
  } finally {
    unlock(join(dir, "x"), 0o600);
    rmSync(dir, { recursive: true, force: true });
  }
};
export const mayReadAll = reads((file) => readFileSync(file, "utf8") === "x");
export const shMayReadAll = reads((file) => spawnSync("sh", ["-c", 'cat "$1"', "sh", file]).status === 0);

// The programs the review uses.
export const TOOLS = ["awk", "cat", "cut", "find", "grep", "head", "ls", "readlink", "sed", "sh", "sort", "tr", "wc", "xargs"];

// A PATH with only the review's own programs, so without Node, and an empty
// folder that comes first in it. On Windows a program doesn't run from another
// folder than its own, so there it is Git Bash's folder, which has no Node.
export function toolsOnly(home, tools = TOOLS) {
  const bin = join(home, "bin");
  mkdirSync(bin);
  if (windows) return { bin, PATH: bin + delimiter + run("cygpath", ["-w", "/usr/bin"], { home }).stdout.trim() };
  for (const tool of tools) symlinkSync(run("sh", ["-c", `command -v ${tool}`], { home }).stdout.trim(), join(bin, tool));
  return { bin, PATH: bin };
}

// How sh writes a path: /c/Users/me for C:\\Users\\me in Git Bash.
export const shPath = (path, home) => (windows ? run("cygpath", ["-u", path], { home }).stdout.trim() : path);

export const skillMd = (name, description = "Made up.") => `---\nname: ${name}\ndescription: ${description}\n---\n\nText.\n`;

export function run(command, args, { home, cwd = home, env = {} }) {
  if (!home) throw new Error("give a temporary home");
  const r = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout: 30000,
    env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home, ...env },
  });
  if (r.error) throw r.error;
  return r;
}
