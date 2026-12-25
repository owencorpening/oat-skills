// Loaded before audit.mjs (node --import). Stands in for the network: no
// request leaves the computer. FAKE says how to answer.
import { writeSync } from "node:fs";

const fake = JSON.parse(process.env.FAKE);
const realTimeout = AbortSignal.timeout.bind(AbortSignal);
// Wait a tenth of a second instead of the script's own limit.
if (fake.slow) AbortSignal.timeout = () => realTimeout(100);

const until = (signal) => new Promise((_, no) => {
  const alive = setInterval(() => {}, 1000);
  signal.addEventListener("abort", () => { clearInterval(alive); no(signal.reason); });
});

globalThis.fetch = async (url, { signal } = {}) => {
  writeSync(2, `ASKED ${url}\n`);
  if (!signal) throw new Error("no time limit");
  if (fake.fails) throw new TypeError("fetch failed\n\u001b[31m");
  if (fake.slow === "answer") await until(signal);
  const res = new Response(fake.body ?? "", { status: fake.status ?? 200 });
  if (fake.slow === "body") res.json = () => until(signal);
  return res;
};
