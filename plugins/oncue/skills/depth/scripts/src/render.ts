/** node dist/render.js <depth.json> [--video] : stills as PNG, and with --video an MP4, beside the spec. */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type Spec } from "./spec.js";

interface Page {
  goto(url: string): Promise<unknown>;
  evaluate<A>(fn: (arg: A) => unknown, arg: A): Promise<unknown>;
  screenshot(o: { path: string }): Promise<unknown>;
  on(event: "pageerror", fn: (e: Error) => void): void;
}
interface Browser { newPage(o: { viewport: { width: number; height: number } }): Promise<Page>; close(): Promise<void> }
interface Playwright { chromium: unknown }
/** The engine's browser search (engine/src/browser.ts): ONCUE_CHROMIUM_PATH, Playwright's browser, then installed Chrome or Edge. */
interface Finder { launchChromium(chromium: unknown, env: NodeJS.ProcessEnv, args: string[]): Promise<Browser> }

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const three = join(dirname(require.resolve("three")), "..");

function loadPlaywright(): Playwright {
  try { return require("playwright") as Playwright; }
  catch { throw new Error("Playwright is not installed. Set NODE_PATH to the folder that holds it, or install it here."); }
}

const html = `<!doctype html><style>body{margin:0}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<body><script type="module" src="/app/scene.js"></script></body>`;

/** Every file under root, keyed by the URL that serves it. A request only picks a key, so it can never name a path. */
const served = (prefix: string, root: string): [string, string][] =>
  readdirSync(root, { recursive: true, encoding: "utf8" }).map((f) => [prefix + f.split(sep).join("/"), join(root, f)]);

async function main(): Promise<void> {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) throw new Error("usage: node dist/render.js <depth.json> [--video]");
  const specPath = resolve(file), dir = dirname(specPath), out = join(dir, "depth");
  const spec: Spec = parseSpec(JSON.parse(readFileSync(specPath, "utf8")));
  mkdirSync(out, { recursive: true });

  const files = new Map<string, string>([
    ...served("/app/", here),
    ...served("/three/", three),
    ...spec.parts.map((part, i): [string, string] => [`/model/${i}.stl`, resolve(dir, part.stl)]),
  ]);
  const server = createServer((req, res) => {
    const url = (req.url ?? "/").split("?")[0] ?? "/";
    const path = url === "/" ? null : files.get(url);
    if (path === undefined) { res.writeHead(404).end(); return; }
    try {
      const body = path ? readFileSync(path) : html;
      res.writeHead(200, { "content-type": path?.endsWith(".js") ? "text/javascript" : path ? "application/octet-stream" : "text/html" }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("no local port");

  const { launchChromium } = require(join(here, "../../../../engine/dist/browser.js")) as Finder;
  const browser = await launchChromium(loadPlaywright().chromium, process.env, ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]);
  try {
    const page = await browser.newPage({ viewport: { width: spec.width, height: spec.height } });
    const errors: Error[] = [];
    page.on("pageerror", (e) => errors.push(e));
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await page.evaluate((s: Spec) => window.boot(s), spec);
    const shot = async (t: number, path: string): Promise<void> => {
      await page.evaluate((at: number) => window.drawAt(at), t);
      await page.screenshot({ path });
    };
    // one decimal when that says the whole time, else every digit, so close times never share a file
    for (const t of spec.stills) await shot(t, join(out, `still-${Number(t.toFixed(1)) === t ? t.toFixed(1) : String(t)}s.png`));
    if (flags.includes("--video")) {
      const frames = join(out, "frames");
      mkdirSync(frames, { recursive: true });
      const count = Math.round(spec.duration * spec.fps);
      for (let i = 0; i < count; i++) await shot(i / spec.fps, join(frames, `${String(i).padStart(5, "0")}.png`));
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(spec.fps), "-i", join(frames, "%05d.png"), // Name the color standard in the file, so every player shows the same colors (BT.601: what the engine's clip unpacking keeps).
        "-vf", "scale=out_color_matrix=bt601:out_range=tv,format=yuv420p,setparams=colorspace=bt470bg:color_primaries=bt709:color_trc=bt709:range=tv",
        "-c:v", "libx264", "-crf", "18", join(out, "clip.mp4")]);
      rmSync(frames, { recursive: true });
    }
    if (errors[0]) throw errors[0];
  } finally { await browser.close(); server.close(); }
  console.log(`Rendered to ${out}`);
}

// The message alone: a stack trace would bury the one next step.
await main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
