// @ts-check
/**
 * Turn a drawn square SVG into the PNG plate a cover takes. Run it from the engine folder:
 *   node svg-to-png.mjs <art.svg> <art.png> [size]
 * Size is the side in pixels, 2160 by default (the size one plate needs for every crop).
 * The page runs no script and loads nothing from the network, so a drawing can only draw.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** @param {string} message @returns {never} */
function fail(message) { console.error(`svg-to-png: ${message}`); process.exit(1); }

const [input, output, sizeArg = "2160"] = process.argv.slice(2);
if (!input || !output) fail("usage: node svg-to-png.mjs <art.svg> <art.png> [size]");
const size = Number(sizeArg);
if (!Number.isInteger(size) || size < 1080 || size > 4320) fail(`size must be a whole number from 1080 to 4320, got "${sizeArg}"`);
if (!/\.png$/i.test(output)) fail(`the output must be a .png file, got "${output}"`);
if (!existsSync(input)) fail(`file not found: ${input}`);
const svg = readFileSync(input, "utf8");
if (!/<svg[\s>]/i.test(svg)) fail(`${input} is not an SVG`);
const words = /<(?:[\w-]+:)?(text|foreignObject)[\s/>]/i.exec(svg);
if (words) fail(`the drawing has text in it (<${words[1]}>); the cover sets its words itself, so remove it`);

const capture = resolve("dist/capture.js");
if (!existsSync(capture)) fail("run this from the engine folder: dist/capture.js is not here");
const { launchBrowser } = await import(pathToFileURL(capture).href);
const browser = await launchBrowser();
try {
  const context = await browser.newContext({ viewport: { width: size, height: size }, javaScriptEnabled: false, offline: true });
  const page = await context.newPage();
  // As an image, not markup: words outside the SVG, scripts and outside files have no way onto the plate.
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  await page.setContent(`<!doctype html><style>*{margin:0}img{display:block;width:${size}px;height:${size}px}</style><img src="${src}" alt="">`);
  const drawn = await page.locator("img").evaluate((el) => /** @type {HTMLImageElement} */ (el).decode().then(() => true, () => false));
  if (!drawn) throw new Error(`${input} could not be drawn; check that it is well-formed SVG with an xmlns`);
  mkdirSync(dirname(resolve(output)), { recursive: true });
  await page.screenshot({ path: output });
} catch (e) {
  console.error(`svg-to-png: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
} finally { await browser.close(); }
if (!process.exitCode) console.log(`${output} (${size}x${size})`);
