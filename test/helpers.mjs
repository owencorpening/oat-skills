// Shared by the tests: temporary folders and running a script with HOME set to
// one of them, so no test can reach the real skills on this computer.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repo = dirname(dirname(fileURLToPath(import.meta.url)));
export const skill = join(repo, "skills", "skillsinator");
export const script = (name) => join(skill, "scripts", name);

export function tempDir(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "oat-skills-test-")));
  t.after(() => {
    spawnSync("chmod", ["-R", "u+rwX", dir]); // some tests lock a folder
    rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

export function write(file, content, mode) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content, mode === undefined ? undefined : { mode });
  return file;
}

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
