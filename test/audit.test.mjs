import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repo, run, script, tempDir } from "./helpers.mjs";

const PAGE = "https://skills.sh/some-one/some.repo/my-skill";

function audit(t, fake, args = ["some-one/some.repo", "my-skill"]) {
  const r = run(process.execPath, ["--import", pathToFileURL(join(repo, "test", "fake-network.mjs")).href, script("audit.mjs"), ...args], {
    home: tempDir(t),
    env: { FAKE: JSON.stringify(fake) },
  });
  const asked = [...r.stderr.matchAll(/^ASKED (.*)$/gm)].map((m) => m[1]);
  assert.equal(r.stderr.replace(/^ASKED .*\n/gm, ""), "");
  return { status: r.status, asked, out: JSON.parse(r.stdout) };
}
const answer = (audits) => ({ body: JSON.stringify({ audits }) });

test("found: every audit, and which providers flag the skill", (t) => {
  const { status, asked, out } = audit(t, answer([
    { provider: "Snyk", status: "PASS", riskLevel: "critical", summary: "Runs\n\u001b[31mcode ", categories: ["REMOTE_CODE"], auditedAt: "2026-12-01T10:00:00Z" },
    { provider: "Socket", status: "warn" },
    { provider: "Other", status: "pass", riskLevel: "LOW" },
  ]));
  assert.equal(status, 0);
  assert.deepEqual(asked, ["https://skills.sh/api/v1/skills/audit/some-one%2Fsome.repo/my-skill"]);
  assert.equal(out.found, true);
  assert.equal(out.page, PAGE);
  assert.deepEqual(out.flagged, ["Snyk", "Socket"]);
  assert.deepEqual(out.audits[0], {
    provider: "Snyk", status: "pass", risk: "CRITICAL", summary: "Runs [31mcode",
    categories: ["remote code"], auditedAt: "2026-12-01", flagged: true,
  });
  assert.deepEqual(out.audits.map((a) => [a.risk, a.flagged]), [["CRITICAL", true], [null, true], ["LOW", false]]);
});

test("the flagged rule: warn or fail, or a medium, high or critical risk", (t) => {
  const cases = [["pass", "LOW", false], ["pass", "SAFE", false], ["pass", "medium", true], ["pass", "HIGH", true], ["fail", "LOW", true], ["Warn", "", true]];
  const { out } = audit(t, answer(cases.map(([status, riskLevel]) => ({ provider: "P", status, riskLevel }))));
  assert.deepEqual(out.audits.map((a) => a.flagged), cases.map((c) => c[2]));
});

test("not found: says there is no audit yet, which is not an error", (t) => {
  const { status, out } = audit(t, { status: 404, body: '{"error":"not_found","message":"No security audits found for this skill."}' });
  assert.equal(status, 0);
  assert.equal(out.found, false);
  assert.match(out.note, /no audit for this skill yet/);
  assert.equal(out.error, undefined);
  assert.deepEqual(audit(t, answer([])).out, out);
});

test("a 404 that isn't skills.sh saying so is an error", (t) => {
  for (const body of ["Not found", "", "{}", '{"error":"no such page"}']) {
    const { out } = audit(t, { status: 404, body });
    assert.deepEqual(out, { found: false, page: PAGE, error: "skills.sh answered 404" }, body);
  }
});

test("no connection, and a server error", (t) => {
  const off = audit(t, { fails: true });
  assert.equal(off.status, 0);
  assert.deepEqual(off.out, { found: false, page: PAGE, error: "could not reach skills.sh (fetch failed [31m)" });
  assert.equal(audit(t, { status: 503 }).out.error, "skills.sh answered 503");
});

test("slow: gives up, before an answer and halfway through one", (t) => {
  for (const slow of ["answer", "body"]) {
    const { status, out } = audit(t, { slow });
    assert.equal(status, 0);
    assert.equal(out.found, false);
    assert.match(out.error, /could not reach skills\.sh \(.*time/, slow);
  }
});

test("a broken answer is an error, not a skill without audits", (t) => {
  for (const body of ["<html>oops", "", "null", "[]", "{}", '{"audits":"none"}', '{"audits":[null,7]}']) {
    const { status, out } = audit(t, { body });
    assert.equal(status, 0);
    assert.equal(out.found, false);
    assert.match(out.error ?? "", /could not be read/, body);
  }
});

test("one broken audit doesn't lose the others", (t) => {
  const { status, out } = audit(t, answer([null, 7, { provider: "Snyk", status: "fail", categories: "x" }]));
  assert.equal(status, 0);
  assert.deepEqual(out.flagged, ["Snyk"]);
});

test("a wrong command asks nothing of the network", (t) => {
  for (const args of [[], ["owner/repo"], ["owner", "skill"], ["https://github.com/a/b", "skill"], ["a/b?x", "skill"]]) {
    const { status, asked, out } = audit(t, {}, args);
    assert.equal(status, 2);
    assert.match(out.error, /usage: node audit\.mjs <owner>\/<repo> <skill-name>/);
    assert.deepEqual(asked, []);
  }
});

test("a skill name can't change the address", (t) => {
  const { asked } = audit(t, { status: 404 }, ["a/b", "x/../../y?z#"]);
  assert.deepEqual(asked, ["https://skills.sh/api/v1/skills/audit/a%2Fb/x%2F..%2F..%2Fy%3Fz%23"]);
});
