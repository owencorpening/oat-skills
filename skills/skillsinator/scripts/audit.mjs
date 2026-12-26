#!/usr/bin/env node
// Skillsinator audit: asks skills.sh for its security audits of one skill.
//
//   node audit.mjs <owner>/<repo> <skill-name>
//
// Prints JSON so Claude can show it before asking to install. Sends only the
// public repo and skill name, the same thing the skills CLI sends. Read-only:
// it changes nothing on this machine.
//
// "flagged" follows the skills CLI's own rule: a warn or fail status, or a
// medium, high or critical risk.

const [source, skill] = process.argv.slice(2);
if (!source || !/^[\w.-]+\/[\w.-]+$/.test(source) || !skill) {
  console.log(JSON.stringify({ error: "usage: node audit.mjs <owner>/<repo> <skill-name>" }));
  process.exit(2);
}

const page = `https://skills.sh/${source}/${encodeURIComponent(skill)}`;
const url = `https://skills.sh/api/v1/skills/audit/${encodeURIComponent(source)}/${encodeURIComponent(skill)}`;
const FLAGGED_RISKS = new Set(["MEDIUM", "HIGH", "CRITICAL"]);

// Keep audit text to one plain line: it comes from a web service, so strip
// control characters and cap its length.
const clean = (s, max = 400) =>
  String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

let res;
try {
  res = await fetch(url, { signal: AbortSignal.timeout(8000) });
} catch (e) {
  console.log(JSON.stringify({ found: false, page, error: `could not reach skills.sh (${clean(e.message, 120)})` }));
  process.exit(0);
}

const stop = (why) => {
  console.log(JSON.stringify({ found: false, page, ...why }));
  process.exit(0);
};
const NO_AUDIT = { note: "skills.sh has no audit for this skill yet; it audits a skill after its first install" };

// "No audit yet" is only what skills.sh itself says: its "not_found", or an
// empty list. A 404 of any other kind, or an answer without a list, is an
// error: the audit may exist.
let data;
try {
  data = await res.json();
} catch (e) {
  if (e.name === "TimeoutError") {
    stop({ error: `could not reach skills.sh (${clean(e.message, 120)})` });
  }
}
if (res.status === 404 && data?.error === "not_found") stop(NO_AUDIT);
if (!res.ok) stop({ error: `skills.sh answered ${res.status}` });
if (!Array.isArray(data?.audits)) stop({ error: "the answer from skills.sh could not be read" });
if (!data.audits.length) stop(NO_AUDIT);

const audits = data.audits.filter((a) => a && typeof a === "object").map((a) => {
  const status = clean(a.status, 20).toLowerCase();
  const risk = clean(a.riskLevel, 20).toUpperCase();
  return {
    provider: clean(a.provider, 60),
    status,
    risk: risk || null,
    summary: clean(a.summary),
    categories: (Array.isArray(a.categories) ? a.categories : []).map((c) => clean(c, 60).replaceAll("_", " ").toLowerCase()),
    auditedAt: clean(a.auditedAt, 40).slice(0, 10),
    flagged: status === "warn" || status === "fail" || FLAGGED_RISKS.has(risk),
  };
});

if (!audits.length) stop({ error: "the answer from skills.sh could not be read" });

console.log(JSON.stringify({
  found: true,
  page,
  flagged: audits.filter((a) => a.flagged).map((a) => a.provider),
  audits,
}, null, 2));
