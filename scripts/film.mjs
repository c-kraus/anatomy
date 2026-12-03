import { chromePort } from "./chrome-port.mjs";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// THWS fork: record a timeline page (kit/timeline.mjs) the way the video-builder's capture.py does,
// with Node and Chrome only (no Python, no Playwright). Same modes, same outputs:
//   check   end frame of every scene, a contact sheet and the layout warnings of window.E.check()
//   stills  one PNG per "scene,t"
//   clips   one MP4 per scene (30 fps, H.264, yuv420p, crf 18, 1920 x 1080) and scenes.json {name: {dur, last}}

if (typeof WebSocket === "undefined" && !process.execArgv.includes("--experimental-websocket")) {
  const child = spawn(process.execPath, ["--experimental-websocket", ...process.argv.slice(1)], { stdio: "inherit" });
  child.on("exit", (code) => process.exit(code ?? 1));
} else {
  await main();
}

function usage() {
  console.log(`Record a THWS timeline page (window.render(scene, t), window.SCENES) frame by frame.

  node film.mjs <page.html> check  <outDir>                  end frame of every scene, sheet.png, layout warnings
  node film.mjs <page.html> stills <outDir> "s,t" ["s,t" …]  one PNG per (scene, time)
  node film.mjs <page.html> clips  <outDir> [scene …]        one MP4 per scene + outDir/scenes.json

  --fps n       frames per second for clips (default 30, as capture.py)
  --width px    stage width (default 1920)    --height px  stage height (default 1080)

Needs Chrome (CHROME_PATH to override) and ffmpeg on PATH for clips and the sheet.`);
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ].filter(Boolean);
  const playwright = join(homedir(), "Library/Caches/ms-playwright");
  if (existsSync(playwright)) for (const dir of readdirSync(playwright).sort().reverse()) candidates.push(join(playwright, dir, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"));
  return candidates.find((path) => existsSync(path));
}

function ffmpeg(...args) {
  const run = spawnSync("ffmpeg", ["-loglevel", "error", "-y", ...args], { stdio: "inherit" });
  if (run.status !== 0) throw new Error(`ffmpeg failed: ${args.join(" ")}`);
}

async function main() {
  const argv = process.argv.slice(2);
  const take = (flag, fallback) => {
    const at = argv.indexOf(flag);
    if (at < 0) return fallback;
    const value = Number(argv[at + 1]);
    argv.splice(at, 2);
    return value;
  };
  const fps = take("--fps", 30);
  const width = take("--width", 1920);
  const height = take("--height", 1080);
  const [target, mode, outArg, ...rest] = argv;
  if (!target || !mode || !outArg || argv.includes("--help")) {
    usage();
    process.exit(argv.includes("--help") ? 0 : 1);
  }
  if (!["check", "stills", "clips"].includes(mode)) {
    console.error(`unknown mode ${mode}`);
    usage();
    process.exit(1);
  }
  const out = resolve(outArg);
  mkdirSync(out, { recursive: true });
  const url = pathToFileURL(resolve(target)).href;
  const binary = chromePath();
  if (!binary) {
    console.error("No Chrome found. Set CHROME_PATH to a Chrome or Chromium binary.");
    process.exit(1);
  }
  const profile = mkdtempSync(join(tmpdir(), "iso-film-"));
  const chrome = spawn(binary, ["--headless=new", ...(process.platform === "linux" ? ["--no-sandbox"] : []), "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--allow-file-access-from-files", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"]);
  const port = await chromePort(chrome, profile);
  const finish = (code) => {
    chrome.kill("SIGKILL");
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {}
    process.exit(code);
  };
  try {
    const page = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    let id = 0;
    const pending = new Map();
    const problems = [];
    let loaded = () => {};
    socket.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.method === "Page.loadEventFired") loaded();
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data);
        pending.delete(data.id);
      } else if (data.method === "Runtime.consoleAPICalled" && data.params.type === "error") {
        problems.push(`console.error: ${data.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" ").slice(0, 400)}`);
      } else if (data.method === "Runtime.exceptionThrown") {
        const detail = data.params.exceptionDetails;
        problems.push(`exception: ${detail.exception?.description ?? detail.text}`.slice(0, 600));
      }
    };
    await new Promise((done) => (socket.onopen = done));
    const send = (method, params = {}) =>
      new Promise((done, fail) => {
        const call = ++id;
        const timer = setTimeout(() => {
          pending.delete(call);
          fail(new Error(`Chrome did not answer ${method} within 60 s`));
        }, 60000);
        pending.set(call, (data) => {
          clearTimeout(timer);
          done(data);
        });
        socket.send(JSON.stringify({ id: call, method, params }));
      });
    const evaluate = async (expression) => {
      const reply = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      const exception = reply.result?.exceptionDetails;
      if (exception) throw new Error(exception.exception?.description ?? exception.text);
      return reply.result?.result?.value;
    };
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    // load twice so web fonts are cached and measured, as capture.py does
    for (let pass = 0; pass < 2; pass++) {
      const load = new Promise((done) => {
        loaded = done;
        setTimeout(done, 10000);
      });
      await send("Page.navigate", { url: `${url}?s=0&t=0` });
      await load;
      await evaluate("document.fonts.ready.then(() => true)");
      await new Promise((done) => setTimeout(done, 400));
    }
    if (problems.length) console.log("JS errors:\n  " + problems.join("\n  "));
    const scenes = await evaluate("window.SCENES || null");
    if (!scenes) throw new Error("the page defines no window.SCENES: build it with kit/timeline.mjs (a --video build)");
    const frame = async (scene, time) => {
      await evaluate(`(()=>{window.render(${scene},${time});return new Promise((done)=>requestAnimationFrame(()=>done(true)))})()`);
    };
    const shoot = async (path, format = "png") => {
      const shot = await send("Page.captureScreenshot", { format, ...(format === "jpeg" ? { quality: 95 } : {}), clip: { x: 0, y: 0, width, height, scale: 1 } });
      writeFileSync(path, Buffer.from(shot.result.data, "base64"));
    };

    if (mode === "check") {
      let warned = false;
      for (const [index, scene] of scenes.entries()) {
        await frame(index, scene.dur);
        await shoot(join(out, `end_${String(index).padStart(2, "0")}.png`));
        for (const warning of (await evaluate("window.E && E.check ? E.check() : []")) ?? []) {
          console.log(`  scene ${String(index).padStart(2, "0")} ${scene.name}: ${warning}`);
          warned = true;
        }
      }
      const rows = Math.ceil(scenes.length / 3);
      ffmpeg("-start_number", "0", "-i", join(out, "end_%02d.png"), "-vf", `scale=640:-1,tile=3x${rows}:padding=8:margin=8:color=white`, "-frames:v", "1", join(out, "sheet.png"));
      const total = scenes.reduce((sum, scene) => sum + scene.dur, 0);
      console.log(`${scenes.length} scenes, ${total.toFixed(1)} s animation -> ${join(out, "sheet.png")}`);
      console.log(warned ? "layout: fix the warnings above, then check again" : "layout: no warnings");
    } else if (mode === "stills") {
      for (const spec of rest) {
        const [scene, time] = spec.split(",").map(Number);
        await frame(scene, time);
        const file = join(out, `still_s${String(scene).padStart(2, "0")}_t${time.toFixed(1).padStart(5, "0")}.png`);
        await shoot(file);
        console.log(file);
      }
    } else {
      const want = rest.length ? rest.map(Number) : scenes.map((_, index) => index);
      for (const index of want) {
        const { name, dur } = scenes[index];
        const dir = join(out, `frames_${name}`);
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir);
        const count = Math.round(dur * fps);
        const started = Date.now();
        for (let i = 0; i <= count; i++) {
          await frame(index, i / fps);
          await shoot(join(dir, `${String(i).padStart(5, "0")}.jpg`), "jpeg");
        }
        const mp4 = join(out, `${name}.mp4`);
        ffmpeg("-framerate", String(fps), "-i", join(dir, "%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", mp4);
        rmSync(dir, { recursive: true, force: true });
        console.log(`${name}: ${count + 1} frames, ${dur} s -> ${mp4} (${((Date.now() - started) / 1000).toFixed(0)} s to record)`);
      }
      const file = join(out, "scenes.json");
      const timing = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
      for (const index of want) timing[scenes[index].name] = { dur: scenes[index].dur, last: scenes[index].last };
      writeFileSync(file, JSON.stringify(timing, null, 1));
    }
    const late = problems.length;
    if (late) console.log(problems.join("\n"));
    socket.close();
    finish(late ? 1 : 0);
  } catch (error) {
    console.error(error);
    finish(1);
  }
}
