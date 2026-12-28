// Drives a Chrome or Chromium that is already on this computer, headless, with
// nothing but Node: its DevTools protocol over Node's own WebSocket.
import { spawn } from "node:child_process";
import { accessSync, constants, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { pathToFileURL } from "node:url";

const runs = (f) => { try { accessSync(f, constants.X_OK); return true; } catch { return false; } };

// CHROME_PATH, then the usual names on PATH, the Mac and Windows apps, and Playwright's own copies.
export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const names = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome", "chrome.exe"];
  const places = (process.env.PATH || "").split(delimiter).flatMap((d) => names.map((n) => join(d, n)));
  places.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium");
  // On Windows, Edge will do too: it is always there and shows pages the same way.
  const { ProgramFiles, "ProgramFiles(x86)": x86, LOCALAPPDATA } = process.env;
  for (const app of ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"]) {
    for (const d of [ProgramFiles, x86, LOCALAPPDATA]) if (d) places.push(join(d, app));
  }
  const cache = LOCALAPPDATA ? join(LOCALAPPDATA, "ms-playwright") : join(homedir(), ".cache/ms-playwright");
  try {
    for (const d of readdirSync(cache).filter((n) => n.startsWith("chromium"))) places.push(join(cache, d, "chrome-linux64/chrome"), join(cache, d, "chrome-linux/chrome"), join(cache, d, "chrome-win64/chrome.exe"));
  } catch { /* no Playwright here */ }
  return places.find(runs) || null;
}

export async function launch(chrome) {
  const dir = mkdtempSync(join(tmpdir(), "picker-chrome-"));
  const proc = spawn(chrome, ["--headless", "--remote-debugging-port=0", `--user-data-dir=${join(dir, "profile")}`,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
    // Pages are local files; no address on the internet can be reached.
    "--host-resolver-rules=MAP * ~NOTFOUND", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const gone = new Promise((done) => proc.once("exit", done));
  const address = await new Promise((done, failed) => {
    let said = "";
    const late = setTimeout(() => { proc.kill("SIGKILL"); failed(new Error(`Chrome didn't start in 30 seconds:\n${said}`)); }, 30000);
    proc.once("error", (e) => { clearTimeout(late); failed(e); });
    gone.then(() => { clearTimeout(late); failed(new Error(`Chrome stopped:\n${said}`)); });
    proc.stderr.on("data", (d) => {
      said += d;
      const m = /DevTools listening on (ws:\S+)/.exec(said);
      if (m) { clearTimeout(late); done(m[1]); }
    });
  });
  const socket = new WebSocket(address);
  await new Promise((done, failed) => { socket.onopen = done; socket.onerror = failed; });
  const waiting = new Map(), listeners = new Set();
  let last = 0;
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) { for (const l of listeners) l(m); return; }
    const { done, failed } = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) failed(new Error(m.error.message)); else done(m.result);
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((done, failed) => {
    waiting.set(++last, { done, failed });
    socket.send(JSON.stringify({ id: last, method, params, sessionId }));
  });

  let pages = 0;
  // A new tab with this HTML. `errors` collects what the page throws or logs as an error.
  async function open(html, { width = 720, height = 800, dark = false } = {}) {
    const file = join(dir, `page${++pages}.html`);
    writeFileSync(file, html);
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    const errors = [];
    let loaded;
    const load = new Promise((done) => { loaded = done; });
    const listen = (m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === "Page.javascriptDialogOpening") { errors.push("a dialog opened"); page("Page.handleJavaScriptDialog", { accept: false }); }
      if (m.method === "Page.loadEventFired") loaded();
    };
    listeners.add(listen);
    await page("Page.enable");
    await page("Runtime.enable");
    await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await page("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
    await page("Page.navigate", { url: pathToFileURL(file).href });
    await load;
    const run = async (fn, ...args) => {
      const r = await page("Runtime.evaluate", { expression: `(${fn})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const keys = { Tab: 9, Enter: 13, " ": 32, End: 35, Home: 36, ArrowUp: 38, ArrowDown: 40 };
    const press = async (key, modifiers = 0) => {
      const text = { Enter: "\r", " ": " " }[key];
      const k = { key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: keys[key], modifiers };
      await page("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", ...k, ...(text ? { text } : {}) });
      await page("Input.dispatchKeyEvent", { type: "keyUp", ...k });
    };
    const type = (text) => page("Input.insertText", { text });
    const picture = async (to) => writeFileSync(to, Buffer.from((await page("Page.captureScreenshot")).data, "base64"));
    const close = async () => { listeners.delete(listen); await send("Target.closeTarget", { targetId }); };
    return { run, press, type, picture, close, errors, cdp: page };
  }

  async function quit() {
    send("Browser.close").catch(() => {});
    const late = setTimeout(() => proc.kill("SIGKILL"), 5000);
    await gone;
    clearTimeout(late);
    socket.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  return { open, quit };
}
