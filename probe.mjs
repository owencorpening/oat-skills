import { spawnSync } from "node:child_process"; import fs from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const d = fs.realpathSync.native(fs.mkdtempSync(join(tmpdir(), "p-")));
const sh = (c, cwd = d) => { const r = spawnSync("sh", ["-c", c], { cwd, encoding: "utf8" }); return [r.status, (r.stdout + r.stderr).trim(), r.error?.code].join("|"); };
const rd = (f) => { try { return fs.readFileSync(f, "utf8"); } catch (e) { return e.code; } };
const f = join(d, "a"); fs.writeFileSync(f, "x");
console.log("exlock const", fs.constants.UV_FS_O_EXLOCK, "O_RDONLY", fs.constants.O_RDONLY);
for (const [n, fl] of [["RDONLY", 0], ["RDWR", 2]]) { const h = fs.openSync(f, fl | 0x10000000); console.log(n, "held: node", rd(f), "| type", spawnSync("cmd", ["/c", "type", f], { encoding: "utf8" }).stderr, "| sh", sh("true <a; echo $?; cat a; [ -r a ]; echo $?")); fs.closeSync(h); }
console.log(spawnSync("icacls", [f, "/deny", "*S-1-1-0:(R)"], { encoding: "utf8" }).stdout); console.log("denied: node", rd(f), "| sh", sh("true <a; echo $?; cat a; [ -r a ]; echo $?"));
console.log(spawnSync("whoami", ["/priv"], { encoding: "utf8" }).stdout.split("\n").filter((l) => /Backup|Restore/.test(l)).join("\n"), sh("type -a sh find sort; uname -s; git config core.autocrlf"));
