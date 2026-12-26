// @ts-check
// Run: node --test scripts/test/onair-prepare.test.mjs
/** Run OnAir's post-kit and publish-log scripts against disposable video folders scaffolded by new-project. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** @param {string} rel */
const at = (rel) => fileURLToPath(new URL(`../../plugins/${rel}`, import.meta.url));
const newProject = at("oncue/skills/new-project/scripts/new-project.mjs");
const prepare = at("onair/skills/prepare/scripts/prepare.mjs");
const { cues, sources } = await import(new URL("../../plugins/onair/skills/prepare/scripts/prepare.mjs", import.meta.url).href);
const log = at("onair/skills/prepare/scripts/log.mjs");
const saveVideos = at("oncue/skills/animate-short/scripts/save-videos.mjs");

const URL_A = "https://example.com/study", URL_B = "https://example.org/report?id=2";
const CREDIT = '"Calm Track" by A. Artist, CC BY 4.0';
// Two sentences with a pause between, then a word far past the 3-second cue length.
const WORDS = [
  ["Nothing", 0.12, 0.4], ["checks", 0.52, 0.84], ["your", 0.92, 1.1], ["model.", 1.2, 1.6],
  ["Until", 2.5, 2.8], ["now", 2.9, 3.2], ["it", 3.3, 3.4], ["was", 3.5, 3.7], ["guesswork", 3.8, 4.4], ["for", 4.5, 4.6], ["everyone", 4.7, 5.2], ["involved", 5.3, 5.9],
  ["today.", 9, 9.5],
].flatMap(([text, start, end], i) => [{ text, type: "word", start, end }, ...(i < 12 ? [{ text: " ", type: "spacing", start: end, end }] : [])]);

/**
 * @param {(folder: string, run: (script: string, ...args: string[]) => import("node:child_process").SpawnSyncReturns<string>, root: string) => void} fn
 * @param {{ format?: "s" | "p", mp4?: boolean, lead?: number }} [options]
 */
function inVideo(fn, { format = "s", mp4 = true, lead } = {}) {
  const root = mkdtempSync(join(tmpdir(), "onair-"));
  try {
    const made = spawnSync(process.execPath, [newProject, root, "demo", format, "onair-test"], { encoding: "utf8" });
    assert.equal(made.status, 0, made.stderr);
    const folder = join(root, "projects", "demo", "videos", `001-${format}-onair-test`);
    /** @param {string} name @param {unknown} body */
    const put = (name, body) => writeFileSync(join(folder, name), typeof body === "string" ? body : JSON.stringify(body));
    put("short.json", { title: "Pick the right model", format: format === "s" ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 }, lines: [{ vo: "Nothing checks your model." }] });
    put("words.json", { words: WORDS });
    put("music.json", { title: "Calm Track", credit: CREDIT });
    put("research.md", `# Research\n\n- [Study](${URL_A}).\n- Report: ${URL_B}\n- Again: ${URL_A}\n`);
    if (mp4) put("short.mp4", "stub");
    if (lead !== undefined) { mkdirSync(join(folder, "build")); put("build/timeline.json", { lead }); }
    fn(folder, (script, ...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: join(root, "library") } }), root);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

/** Cue start and end in whole milliseconds, read back from the SRT text. @param {string} srt */
const cueTimes = (srt) => [...srt.matchAll(/(\d+):(\d+):(\d+),(\d+) --> (\d+):(\d+):(\d+),(\d+)\n(.+)/g)].map((m) => {
  const n = m.slice(1, 9).map(Number);
  const ms = (/** @type {number} */ i) => (((n[i] ?? 0) * 60 + (n[i + 1] ?? 0)) * 60 + (n[i + 2] ?? 0)) * 1000 + (n[i + 3] ?? 0);
  return { start: ms(0), end: ms(4), text: m[9] ?? "" };
});

test("captions.srt cues start and end on the words' own times, shifted by the render's lead", () => inVideo((folder, run) => {
  const r = run(prepare, folder);
  assert.equal(r.status, 0, r.stderr);
  const cues = cueTimes(readFileSync(join(folder, "publish", "captions.srt"), "utf8"));
  assert.deepEqual(cues.map((c) => c.text), ["Nothing checks your model.", "Until now it was guesswork for everyone", "involved", "today."]);
  assert.deepEqual(cues.map((c) => [c.start, c.end]), [[620, 2100], [3000, 5700], [5800, 6400], [9500, 10000]]);
  for (const c of cues) assert.ok(c.text.length <= 42, `cue too long: ${c.text}`);
}, { lead: 0.5 }));

test("without a timeline the captions use the engine's 0.3 second lead", () => inVideo((folder, run) => {
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(cueTimes(readFileSync(join(folder, "publish", "captions.srt"), "utf8"))[0]?.start, 420);
}));

test("copy.md carries the title, the music credit and each research source once, with #Shorts on a vertical video", () => inVideo((folder, run) => {
  assert.equal(run(prepare, folder).status, 0);
  const copy = readFileSync(join(folder, "publish", "copy.md"), "utf8");
  const youtube = copy.slice(copy.indexOf("## YouTube"), copy.indexOf("## Instagram"));
  assert.ok(youtube.includes("Title: Pick the right model"), "title missing from the YouTube block");
  assert.ok(youtube.includes(CREDIT) && copy.slice(copy.indexOf("## Instagram")).includes(CREDIT), "credit missing from a block");
  assert.equal(youtube.split(URL_A).length - 1, 1, "a repeated source should appear once");
  assert.ok(youtube.includes(URL_B) && !youtube.includes(`${URL_A})`), "source URL missing or carrying markdown punctuation");
  assert.match(youtube, /#Shorts/);
  assert.match(copy, /^Approved: no$/m);
  assert.equal(copy.split("<!-- write:").length - 1, 7, "only the seven spots to fill may carry the marker the connectors look for");
  assert.match(youtube, /^### Tags\n\n<!-- write:/m, "the YouTube block needs a Tags spot to draft");
}));

test("a landscape video gets no #Shorts and is flagged as not a Reel", () => inVideo((folder, run) => {
  putCover(folder, "16x9");
  assert.equal(run(prepare, folder).status, 0);
  assert.doesNotMatch(readFileSync(join(folder, "publish", "copy.md"), "utf8"), /#Shorts/);
  const checks = JSON.parse(readFileSync(join(folder, "publish", "checks.json"), "utf8"));
  assert.equal(checks.platforms.youtube.ok, true, JSON.stringify(checks));
  assert.equal(checks.platforms.instagram.ok, false);
}, { format: "p" }));

test("checks.json flags a missing short.mp4 for every platform", () => inVideo((folder, run) => {
  assert.equal(run(prepare, folder).status, 0);
  const checks = JSON.parse(readFileSync(join(folder, "publish", "checks.json"), "utf8"));
  assert.equal(checks.video.exists, false);
  for (const p of ["youtube", "instagram"]) {
    assert.equal(checks.platforms[p].ok, false);
    assert.match(checks.platforms[p].problems.join(" "), /short\.mp4/);
  }
}, { mp4: false }));

test("a second prepare keeps reviewed copy unless forced", () => inVideo((folder, run) => {
  assert.equal(run(prepare, folder).status, 0);
  const file = join(folder, "publish", "copy.md");
  writeFileSync(file, readFileSync(file, "utf8").replace("Approved: no", "Approved: 2026-12-15"));
  assert.equal(run(prepare, folder).status, 0);
  assert.match(readFileSync(file, "utf8"), /^Approved: 2026-12-15$/m);
  assert.equal(run(prepare, folder, "--force").status, 0);
  assert.match(readFileSync(file, "utf8"), /^Approved: no$/m);
}));

test("prepare stops on a folder with no short.json", () => {
  const dir = mkdtempSync(join(tmpdir(), "onair-empty-"));
  try {
    const r = spawnSync(process.execPath, [prepare, dir], { encoding: "utf8" });
    assert.equal(r.status, 1);
    assert.ok(!existsSync(join(dir, "publish")), "nothing should be written");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const WATCH = "https://youtu.be/abc123XYZ_-";

test("--check fails before a post is logged and passes after", () => inVideo((folder, run) => {
  assert.equal(run(log, "--check", folder, "youtube").status, 1);
  const r = run(log, folder, "youtube", "--url", WATCH, "--visibility", "unlisted");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(run(log, "--check", folder, "youtube").status, 0);
  assert.equal(run(log, "--check", folder, "instagram").status, 1, "another platform is still unposted");
}));

test("a logged post reaches log.json, the NOTES.md Published line and the project README row", () => inVideo((folder, run, root) => {
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  const { posts } = JSON.parse(readFileSync(join(folder, "publish", "log.json"), "utf8"));
  assert.equal(posts.length, 1);
  assert.deepEqual({ ...posts[0], date: "" }, { platform: "youtube", url: WATCH, visibility: "unlisted", date: "" });
  assert.match(posts[0].date, /^\d{4}-\d{2}-\d{2}$/);
  const notes = readFileSync(join(folder, "NOTES.md"), "utf8");
  assert.ok(notes.includes(`- [x] Published: YouTube (unlisted): URL: ${WATCH} Date: ${posts[0].date}`), notes);
  assert.ok(!notes.includes("Published: URL: ______"), "the empty placeholder line should be replaced");
  const row = readFileSync(join(root, "projects", "demo", "README.md"), "utf8").split("\n").find((l) => l.includes("001-s-onair-test")) ?? "";
  assert.ok(row.includes(`[YouTube](${WATCH})`), row);
}));

test("a second post for the same platform is refused without --force, and each platform keeps its own line", () => inVideo((folder, run) => {
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  const before = readFileSync(join(folder, "NOTES.md"), "utf8") + readFileSync(join(folder, "publish", "log.json"), "utf8");
  const again = run(log, folder, "youtube", "--url", "https://youtu.be/other", "--visibility", "public");
  assert.equal(again.status, 1);
  assert.match(again.stderr, /already/);
  assert.equal(readFileSync(join(folder, "NOTES.md"), "utf8") + readFileSync(join(folder, "publish", "log.json"), "utf8"), before, "the refused run must change nothing");
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "public", "--force").status, 0);
  assert.equal(run(log, folder, "instagram", "--url", "https://www.instagram.com/reel/Cx1/", "--visibility", "public").status, 0);
  const { posts } = JSON.parse(readFileSync(join(folder, "publish", "log.json"), "utf8"));
  assert.deepEqual(posts.map((/** @type {{ platform: string, visibility: string }} */ p) => [p.platform, p.visibility]), [["youtube", "public"], ["instagram", "public"]]);
  const published = readFileSync(join(folder, "NOTES.md"), "utf8").split("\n").filter((l) => l.includes("Published:"));
  assert.equal(published.length, 2, published.join("\n"));
  assert.match(published[0] ?? "", /YouTube \(public\)/);
  assert.match(published[1] ?? "", /Instagram \(public\)/);
}));

for (const [label, args] of /** @type {[string, string[]][]} */ ([
  ["a URL that is not http(s)", ["youtube", "--url", "javascript:alert(1)", "--visibility", "unlisted"]],
  ["an unknown visibility", ["youtube", "--url", WATCH, "--visibility", "secret"]],
  ["a platform that is not a plain word", ["you tube|x", "--url", WATCH, "--visibility", "unlisted"]],
  ["a missing URL", ["youtube", "--visibility", "unlisted"]],
])) {
  test(`log.mjs rejects ${label} and writes nothing`, () => inVideo((folder, run) => {
    assert.equal(run(log, folder, ...args).status, 2);
    assert.ok(!existsSync(join(folder, "publish", "log.json")));
  }));
}

test("an older scripts/ layout gets its Published line in CHECKLIST.md and its README row filled", () => {
  const root = mkdtempSync(join(tmpdir(), "onair-legacy-"));
  try {
    const folder = join(root, "projects", "demo", "scripts", "004-s-old-layout");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "short.json"), JSON.stringify({ title: "Old", lines: [] }));
    writeFileSync(join(folder, "CHECKLIST.md"), "# Checklist\n\n- [ ] Review: watched\n- [ ] Published: URL: ______ Date: ______\n\nDrive copy: none\n");
    const readme = join(root, "projects", "demo", "README.md");
    writeFileSync(readme, "## Videos\n\n| Video | Format | Status | Published |\n|---|---|---|---|\n| `004-s-old-layout` | Short (9:16) | Rendered | |\n");
    const run = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [log, ...args], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: join(root, "library") } });
    assert.equal(run(folder, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
    const list = readFileSync(join(folder, "CHECKLIST.md"), "utf8");
    assert.ok(list.includes(`- [x] Published: YouTube (unlisted): URL: ${WATCH}`), list);
    assert.ok(list.endsWith("Drive copy: none\n"), "the rest of the checklist must be kept");
    assert.ok(readFileSync(readme, "utf8").includes(`| [YouTube](${WATCH}) |`));
    assert.equal(run("--check", folder, "youtube").status, 0);
    writeFileSync(join(folder, "CHECKLIST.md"), "# Checklist\n");
    assert.equal(run("--check", folder, "youtube").status, 3, "a post in log.json but gone from the notes is damage, not an unposted video");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("logging one platform keeps Published lines and README links it did not write", () => inVideo((folder, run, root) => {
  const notes = join(folder, "NOTES.md"), readme = join(root, "projects", "demo", "README.md");
  const tiktok = "- [x] Published: TikTok (public): URL: https://tiktok.com/a Date: 2026-01-01";
  writeFileSync(notes, readFileSync(notes, "utf8").replace("- [ ] Published:", `${tiktok}\n- [ ] Published:`));
  writeFileSync(readme, readFileSync(readme, "utf8").replace("| Not started | |", "| Not started | [TikTok](https://tiktok.com/a) |"));
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "public", "--force").status, 0);
  const published = readFileSync(notes, "utf8").split("\n").filter((l) => l.includes("Published:"));
  assert.deepEqual(published.map((l) => l.replace(/Date: .*/, "")), [`${tiktok}`.replace(/Date: .*/, ""), `- [x] Published: YouTube (public): URL: ${WATCH} `]);
  const row = readFileSync(readme, "utf8").split("\n").find((l) => l.includes("001-s-onair-test")) ?? "";
  assert.ok(row.endsWith(`| [TikTok](https://tiktok.com/a), [YouTube](${WATCH}) |`), row);
}));

test("a NOTES.md with Windows line endings keeps them on every line", () => inVideo((folder, run) => {
  const notes = join(folder, "NOTES.md");
  writeFileSync(notes, readFileSync(notes, "utf8").replace(/\n/g, "\r\n"));
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  const text = readFileSync(notes, "utf8");
  assert.match(text, /Published: YouTube \(unlisted\)/);
  assert.equal(text.replace(/\r\n/g, "").includes("\n"), false, "a bare line feed was written into a CRLF file");
}));

test("--check needs the platform's own Published line, and a damaged log.json is refused, not trusted", () => inVideo((folder, run) => {
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  const notes = join(folder, "NOTES.md"), file = join(folder, "publish", "log.json");
  writeFileSync(notes, readFileSync(notes, "utf8").replace("Published: YouTube (unlisted)", "Published: Vimeo (unlisted)"));
  assert.equal(run(log, "--check", folder, "youtube").status, 3, "the URL on another platform's line must not count");
  for (const posts of [[null], [{ platform: "youtube" }], [{ platform: "youtube", url: 5, visibility: "unlisted", date: "2026-12-15" }]]) {
    writeFileSync(file, JSON.stringify({ posts }));
    const r = run(log, "--check", folder, "youtube");
    assert.equal(r.status, 3, JSON.stringify(posts));
    assert.match(r.stderr, /log\.json/);
    assert.doesNotMatch(r.stderr, /TypeError|    at /, "a stack trace instead of a message");
  }
}));

test("a word with no start or end time is left out of the captions instead of breaking a cue", () => {
  assert.deepEqual(cues([{ text: "hello", start: 0, end: 1 }, { text: "lost" }, { text: "late", end: 2 }, { text: "world", start: 1.1, end: 1.5 }], 0.5), [{ start: 0.5, end: 2, text: "hello world" }]);
});

test("a source link keeps its own brackets and loses only Markdown's", () => {
  assert.deepEqual(sources("([wiki](https://a.example/x_(y))) and (https://b.example/z)."), ["https://a.example/x_(y)", "https://b.example/z"]);
});

test("a square video is not a Reel", () => inVideo((folder, run) => {
  writeFileSync(join(folder, "short.json"), JSON.stringify({ title: "Square", format: { width: 1080, height: 1080 }, lines: [] }));
  assert.equal(run(prepare, folder).status, 0);
  const checks = JSON.parse(readFileSync(join(folder, "publish", "checks.json"), "utf8"));
  assert.equal(checks.platforms.instagram.ok, false);
  assert.match(checks.platforms.instagram.problems.join(" "), /vertical/);
}));

/** Save every video under root/projects into root/library with oncue's save-videos, as collect-videos does.
 * @param {string} root @returns {string} the test video's library folder */
function saveToLibrary(root) {
  const r = spawnSync(process.execPath, [saveVideos, join(root, "projects"), "--copy"], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: join(root, "library") } });
  assert.equal(r.status, 0, r.stderr);
  return join(root, "library", "demo", "001-s-onair-test");
}

/** A cover file whose first bytes are a PNG's, padded to `bytes`. @param {string} folder @param {string} shape */
function putCover(folder, shape, bytes = 64, head = PNG) {
  mkdirSync(join(folder, "cover"), { recursive: true });
  const b = Buffer.alloc(bytes); head.copy(b);
  writeFileSync(join(folder, "cover", `cover-${shape}.png`), b);
}
const PNG = Buffer.from("89504e470d0a1a0a", "hex");
/** @param {string} folder */
const youtubeChecks = (folder) => JSON.parse(readFileSync(join(folder, "publish", "checks.json"), "utf8")).platforms.youtube;

test("a Short without its 9x16 cover is blocked for YouTube, and names the cover skill; a 16x9 cover does not stand in", () => inVideo((folder, run) => {
  putCover(folder, "16x9");
  assert.equal(run(prepare, folder).status, 0);
  const yt = youtubeChecks(folder);
  assert.equal(yt.ok, false);
  assert.match(yt.problems.join(" "), /9x16.*cover skill/);
  putCover(folder, "9x16");
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(youtubeChecks(folder).ok, true, JSON.stringify(youtubeChecks(folder)));
  assert.equal(youtubeChecks(folder).thumbnail, "cover/cover-9x16.png");
}));

test("a cover over 2 MB or not a PNG or JPEG is blocked, not sent to YouTube", () => inVideo((folder, run) => {
  putCover(folder, "9x16", 2 * 1024 * 1024 + 1);
  assert.equal(run(prepare, folder).status, 0);
  assert.match(youtubeChecks(folder).problems.join(" "), /2\.0 MB.*under 2 MB/);
  putCover(folder, "9x16", 64, Buffer.from("GIF89a"));
  assert.equal(run(prepare, folder).status, 0);
  assert.match(youtubeChecks(folder).problems.join(" "), /not a PNG or JPEG/);
  putCover(folder, "9x16", 64, Buffer.from("ffd8ffe0", "hex"));
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(youtubeChecks(folder).ok, true, "a JPEG is a valid thumbnail");
}));

test("a kit approved before tags still uploads, with a warning; tags over 500 characters warn too", () => inVideo((folder, run) => {
  putCover(folder, "9x16");
  assert.equal(run(prepare, folder).status, 0);
  const file = join(folder, "publish", "copy.md"), copy = readFileSync(file, "utf8");
  assert.deepEqual(youtubeChecks(folder).warnings, [], "a fresh kit has its Tags spot");
  writeFileSync(file, copy.replace(/### Tags\n\n.*\n/, ""));
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(youtubeChecks(folder).ok, true, "a missing Tags line must not block an approved kit");
  assert.match(youtubeChecks(folder).warnings.join(" "), /no Tags line/);
  writeFileSync(file, copy.replace(/(### Tags\n\n).*\n/, `$1${Array(60).fill("model picker").join(", ")}\n`));
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(youtubeChecks(folder).ok, true);
  assert.match(youtubeChecks(folder).warnings.join(" "), /tags are \d+ characters; YouTube allows 500/);
}));

test("a cover of exactly 2 MB is blocked: YouTube wants it under 2 MB", () => inVideo((folder, run) => {
  putCover(folder, "9x16", 2 * 1024 * 1024);
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(youtubeChecks(folder).ok, false);
  assert.match(youtubeChecks(folder).problems.join(" "), /under 2 MB/);
}));

test("a cover path that is a folder is reported, not a crash that leaves an old checks.json", () => inVideo((folder, run) => {
  mkdirSync(join(folder, "cover", "cover-9x16.png"), { recursive: true });
  const r = run(prepare, folder);
  assert.equal(r.status, 0, r.stderr);
  assert.match(youtubeChecks(folder).problems.join(" "), /not a PNG or JPEG/);
}));

test("a cover beside short.mp4, as in a library folder, is the thumbnail", () => inVideo((folder, run) => {
  const b = Buffer.alloc(64); PNG.copy(b);
  writeFileSync(join(folder, "cover-9x16.png"), b);
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(youtubeChecks(folder).thumbnail, "cover-9x16.png");
  assert.equal(youtubeChecks(folder).ok, true);
}));

test("an empty Tags line warns, like a missing one", () => inVideo((folder, run) => {
  putCover(folder, "9x16");
  assert.equal(run(prepare, folder).status, 0);
  const file = join(folder, "publish", "copy.md");
  writeFileSync(file, readFileSync(file, "utf8").replace(/(### Tags\n\n).*\n/, "$1\n"));
  assert.equal(run(prepare, folder).status, 0);
  assert.equal(youtubeChecks(folder).ok, true);
  assert.match(youtubeChecks(folder).warnings.join(" "), /Tags line/);
}));

test("YouTube's tag length counts the commas and the quotes around a tag with a space", async () => {
  const { tagsLength, checkCopy } = await import(new URL("../../plugins/onair/skills/prepare/scripts/prepare.mjs", import.meta.url).href);
  assert.equal(tagsLength("oncue, claude code"), 5 + 1 + 11 + 2);
  assert.equal(tagsLength(" a ,b,, "), 3, "blank tags and padding are not counted");
  const tags = (/** @type {string} */ line) => `## YouTube\n\nTitle: t\n\n### Description\n\nd\n\n### Hashtags\n\n#a\n\n### Tags\n\n${line}\n`;
  assert.deepEqual(checkCopy(tags(Array(100).fill("abcd").join(","))).problems, [], "100 four-letter tags and 99 commas is 499");
  assert.match(checkCopy(tags(Array(101).fill("abcd").join(","))).problems.join(" "), /YouTube: Tags is 504 characters; the limit is 500/);
});

test("checks.json names the covers it finds in cover/", () => inVideo((folder, run) => {
  mkdirSync(join(folder, "cover"));
  writeFileSync(join(folder, "cover", "cover-16x9.png"), "wide");
  assert.equal(run(prepare, folder).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(folder, "publish", "checks.json"), "utf8")).covers, { "16x9": "cover/cover-16x9.png", "9x16": null });
}));

test("from a library folder alone, with the source deleted, the kit, covers, approved copy and earlier posts are all found", () => inVideo((folder, run, root) => {
  mkdirSync(join(folder, "cover"));
  writeFileSync(join(folder, "cover", "cover-9x16.png"), "tall");
  writeFileSync(join(folder, "cover", "cover-16x9.png"), "wide");
  assert.equal(run(prepare, folder).status, 0);
  const copyFile = join(folder, "publish", "copy.md");
  writeFileSync(copyFile, readFileSync(copyFile, "utf8").replace("Approved: no", "Approved: 2026-12-16"));
  assert.equal(run(log, folder, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  const lib = saveToLibrary(root);
  rmSync(join(root, "projects"), { recursive: true, force: true }); // the worktree is deleted
  for (const target of [lib, join(lib, "video.md")]) {
    const r = run(prepare, target);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes(`video folder: ${lib}`), r.stdout);
  }
  assert.match(readFileSync(join(lib, "publish", "copy.md"), "utf8"), /^Approved: 2026-12-16$/m, "the approved copy must survive");
  assert.equal(cueTimes(readFileSync(join(lib, "publish", "captions.srt"), "utf8")).length, 4, "captions need the saved word timings");
  const checks = JSON.parse(readFileSync(join(lib, "publish", "checks.json"), "utf8"));
  assert.equal(checks.video.exists, true);
  assert.equal(checks.platforms.instagram.ok, true, JSON.stringify(checks));
  assert.deepEqual(checks.covers, { "16x9": "cover-16x9.png", "9x16": "cover-9x16.png" });
  assert.equal(run(log, "--check", lib, "youtube").status, 0, "a post made from the worktree must still count, or it is posted twice");
  assert.equal(run(log, "--check", join(lib, "video.md"), "instagram").status, 1);
  assert.equal(run(log, join(lib, "video.md"), "instagram", "--url", "https://www.instagram.com/reel/Cx1/", "--visibility", "public").status, 0);
  assert.equal(run(log, "--check", lib, "instagram").status, 0);
}));

test("a library folder whose source still exists is worked on at the source, so there is one kit and one log", () => inVideo((folder, run, root) => {
  const lib = saveToLibrary(root);
  const r = run(prepare, lib);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes(`video folder: ${folder}`), r.stdout);
  assert.ok(existsSync(join(folder, "publish", "copy.md")));
  assert.ok(!existsSync(join(lib, "publish")), "nothing should be written in the library while the source exists");
  assert.equal(run(log, lib, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  assert.ok(existsSync(join(folder, "publish", "log.json")));
  assert.equal(run(log, "--check", folder, "youtube").status, 0);
}));

test("a library folder with no saved short.json and no source says to save it again", () => {
  const dir = mkdtempSync(join(tmpdir(), "onair-lib-"));
  try {
    writeFileSync(join(dir, "short.mp4"), "stub");
    writeFileSync(join(dir, "video.md"), `---\ntitle: "Old"\nsource: ${JSON.stringify(join(dir, "gone"))}\nvideo: short.mp4\n---\n`);
    const r = spawnSync(process.execPath, [prepare, dir], { encoding: "utf8" });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /collect-videos/);
    assert.ok(!existsSync(join(dir, "publish")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a post made from the library while the source was gone still counts once the source is back", () => inVideo((folder, run, root) => {
  const lib = saveToLibrary(root);
  const projects = join(root, "projects"), away = join(root, "projects-away");
  renameSync(projects, away); // the worktree is gone
  assert.equal(run(log, lib, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  renameSync(away, projects); // and checked out again at the same path
  const r = run(log, "--check", lib, "youtube");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(run(log, lib, "youtube", "--url", "https://youtu.be/again", "--visibility", "unlisted").status, 1, "a second upload must be refused");
  assert.equal(run(log, "--check", folder, "youtube").status, 0, "the source now holds the post too");
  assert.match(readFileSync(join(folder, "NOTES.md"), "utf8"), /Published: YouTube \(unlisted\): URL: https:\/\/youtu\.be\/abc123XYZ_-/, "the refused upload still merges the library post into the source's records");
}));

test("a post made from the library still counts when the gate is given the source folder", () => inVideo((folder, run, root) => {
  const lib = saveToLibrary(root);
  const projects = join(root, "projects"), away = join(root, "projects-away");
  renameSync(projects, away);
  assert.equal(run(log, lib, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  renameSync(away, projects);
  const env = { ...process.env, ONCUE_VIDEOS: join(root, "library") };
  const r = spawnSync(process.execPath, [log, "--check", folder, "youtube"], { encoding: "utf8", env });
  assert.equal(r.status, 0, `the library's post must be found from the source, or it is posted twice: ${r.stderr}`);
  const again = spawnSync(process.execPath, [log, folder, "youtube", "--url", "https://youtu.be/again", "--visibility", "unlisted"], { encoding: "utf8", env });
  assert.equal(again.status, 1, "a second upload must be refused");
}));

// Skipped on Windows: the stand-in ffprobe is a #!/bin/sh script found through a ":"-joined PATH, neither of which Windows runs.
test("a vertical video up to 3 minutes is a Reel; a longer one is flagged", { skip: process.platform === "win32" }, () => inVideo((folder, _run, root) => {
  // A stand-in ffprobe that reports the length under test, so no real video or ffmpeg is needed.
  const bin = join(root, "bin");
  mkdirSync(bin);
  /** @param {number} s */
  const lengthOf = (s) => {
    writeFileSync(join(bin, "ffprobe"), `#!/bin/sh\necho ${s}\n`, { mode: 0o755 });
    const r = spawnSync(process.execPath, [prepare, folder, "--force"], { encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
    assert.equal(r.status, 0, r.stderr);
    const checks = JSON.parse(readFileSync(join(folder, "publish", "checks.json"), "utf8"));
    assert.equal(checks.video.seconds, s, "the stand-in ffprobe must be the one used");
    return checks.platforms.instagram;
  };
  assert.equal(lengthOf(120).ok, true, "a 2 minute Reel is allowed");
  assert.equal(lengthOf(180).ok, true, "a 3 minute Reel is allowed");
  const long = lengthOf(190);
  assert.equal(long.ok, false);
  assert.match(long.problems.join("\n"), /190/);
}));

/** Every file under dir with its text, to show that a run changed nothing. @param {string} dir */
const snapshot = (dir) => Object.fromEntries(readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => statSync(join(dir, f)).isFile()).sort().map((f) => [f, readFileSync(join(dir, f), "utf8")]));

/** Save the video, then log a YouTube post from the library while the source is away. @param {string} root @returns {string} the library folder */
function postFromLibrary(root, run = (/** @type {string[]} */ ...a) => spawnSync(process.execPath, [log, ...a], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: join(root, "library") } })) {
  const lib = saveToLibrary(root);
  const projects = join(root, "projects"), away = join(root, "projects-away");
  renameSync(projects, away);
  assert.equal(run(lib, "youtube", "--url", WATCH, "--visibility", "unlisted").status, 0);
  renameSync(away, projects);
  return lib;
}

test("--check finds a library post and writes nothing", () => inVideo((folder, run, root) => {
  postFromLibrary(root);
  const before = snapshot(root);
  const r = run(log, "--check", folder, "youtube");
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(snapshot(root), before, "a check must not change any file");
}));

test("a library that cannot be read stops the gate as damaged records, never as unposted", () => inVideo((folder, _run, root) => {
  const file = join(root, "not-a-folder");
  writeFileSync(file, "x");
  const r = spawnSync(process.execPath, [log, "--check", folder, "youtube"], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: file } });
  assert.equal(r.status, 3, r.stderr);
}));

test("a source reached through a symlink still finds its library post", () => inVideo((folder, run, root) => {
  postFromLibrary(root);
  const link = join(root, "linked");
  symlinkSync(join(root, "projects"), link);
  const r = run(log, "--check", join(link, "demo", "videos", "001-s-onair-test"), "youtube");
  assert.equal(r.status, 0, r.stderr);
}));

test("a second library copy of the same source is read when the gate is given the first", () => inVideo((folder, run, root) => {
  const lib = postFromLibrary(root);
  const copy = join(root, "library", "demo", "001-s-onair-test-copy");
  cpSync(lib, copy, { recursive: true });
  rmSync(join(lib, "publish"), { recursive: true, force: true }); // the post is only in the copy now
  assert.equal(run(log, "--check", lib, "youtube").status, 0, "the copy's post must count");
}));

test("a damaged library log is never read as an unposted video", () => inVideo((folder, run, root) => {
  const lib = saveToLibrary(root);
  mkdirSync(join(lib, "publish"));
  writeFileSync(join(lib, "publish", "log.json"), "not json");
  const r = run(log, "--check", lib, "youtube");
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stderr, /log\.json/);
}));

const reviewPage = at("onair/skills/prepare/scripts/review-page.mjs");
const blogDest = at("onair/skills/prepare/scripts/blog-destination.mjs");
const { checkCopy, copyFields, LIMITS } = await import(new URL("../../plugins/onair/skills/prepare/scripts/prepare.mjs", import.meta.url).href);
const { postText } = await import(new URL("../../plugins/onair/skills/prepare/scripts/blog-destination.mjs", import.meta.url).href);

/** Fill every write marker in copy.md; `short` sets the X, Threads and Bluesky post. @param {string} folder @param {string} [short] */
function fillCopy(folder, short = "Two Back buttons, two jobs. https://example.com/v") {
  const file = join(folder, "publish", "copy.md");
  const filled = readFileSync(file, "utf8")
    .replace(/<!-- write: one or two lines[^>]*-->/, short)
    .replace(/<!-- write: [^>]*hashtags -->/g, "#Volunteering #HowTo")
    .replace(/<!-- write: [^>]*-->/g, "A plain paragraph about the video.");
  writeFileSync(file, filled);
  return filled;
}

test("copy.md drafts every platform group, and blog.md carries the story's facts", () => inVideo((folder, run) => {
  writeFileSync(join(folder, "story.md"), "# S\n\n## Story\nText.\n\n## Facts used\n- The top Back leaves the check-in. Source: x\n- The bottom Back goes back one step. Source: y\n\n## Open questions\n- none\n");
  assert.equal(run(prepare, folder).status, 0);
  const sections = Object.keys(copyFields(readFileSync(join(folder, "publish", "copy.md"), "utf8")));
  assert.deepEqual(sections, ["YouTube", "Instagram", "LinkedIn and Facebook", "X, Threads and Bluesky"]);
  for (const l of LIMITS) assert.ok(sections.includes(l.section), `no section for ${l.platform}`);
  const blog = readFileSync(join(folder, "publish", "blog.md"), "utf8");
  assert.match(blog, /- The top Back leaves the check-in\./);
  assert.match(blog, /- The bottom Back goes back one step\./);
  assert.ok(!blog.includes("- none"), "a bullet from another section leaked into the facts");
}));

test("--check-copy passes filled copy and names the platform whose limit a field passes", () => inVideo((folder, run) => {
  assert.equal(run(prepare, folder).status, 0);
  const marked = run(prepare, folder, "--check-copy");
  assert.equal(marked.status, 0, "markers alone are reported, not a limit failure");
  assert.match(marked.stdout, /write marker\(s\) left/);
  fillCopy(folder, `${"a".repeat(270)}`);
  const ok = run(prepare, folder, "--check-copy");
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /fits every platform's limits/);
  fillCopy(folder, `${"a".repeat(281)}`);
  assert.equal(run(prepare, folder, "--force").status, 0);
  fillCopy(folder, "b".repeat(281));
  const over = run(prepare, folder, "--check-copy");
  assert.equal(over.status, 1);
  assert.match(over.stdout, /X: Post is 281 characters; the limit is 280/);
  assert.ok(!/Bluesky|Threads/.test(over.stdout), "281 fits Bluesky and Threads");
}));

test("a title over 100 characters and over 30 hashtags are caught", () => {
  const md = "# Post kit: t\n\n## YouTube\n\nTitle: " + "t".repeat(101) + "\n\n### Description\n\nd\n\n## Instagram\n\n### Caption\n\nc\n\n### Hashtags\n\n" + Array.from({ length: 31 }, (_, i) => `#t${i}`).join(" ") + "\n\n## LinkedIn and Facebook\n\n### Post\n\np\n\n## X, Threads and Bluesky\n\n### Post\n\nx\n";
  const { problems, markers } = checkCopy(md);
  assert.equal(markers, 0);
  assert.ok(problems.some((p) => p.startsWith("YouTube: Title is 101")), problems.join("\n"));
  assert.ok(problems.some((p) => p.startsWith("Instagram: Hashtags is 31 hashtags")), problems.join("\n"));
});

test("the review page has a copy button per field that copies exactly that field", () => inVideo((folder, run) => {
  assert.equal(run(prepare, folder).status, 0);
  const filled = fillCopy(folder);
  const r = run(reviewPage, folder);
  assert.equal(r.status, 0, r.stderr);
  const page = readFileSync(join(folder, "publish", "review.html"), "utf8");
  const unescape = (/** @type {string} */ s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const fields = copyFields(filled);
  for (const [section, f] of Object.entries(fields)) {
    assert.ok(page.includes(`<h2>${section.replace(/&/g, "&amp;")}</h2>`), `no section ${section}`);
    for (const text of Object.values(f)) {
      const id = [...page.matchAll(/<pre(?: hidden)? id="([a-z]\d+)">([\s\S]*?)<\/pre>/g)].find((m) => unescape(m[2] ?? "") === text)?.[1];
      assert.ok(id, `no copyable text for a ${section} field`);
      assert.ok(page.includes(`data-copy="${id}"`), `no copy button for a ${section} field`);
    }
  }
  assert.match(page, /Not approved yet/);
}));

test("the blog page copies the post as Markdown and as plain text, and per section", () => inVideo((folder, run) => {
  assert.equal(run(prepare, folder).status, 0);
  writeFileSync(join(folder, "publish", "blog.md"), "# Two Back buttons\n\n## Summary\n\nWhich Back to use.\n\n## Post\n\n### The top Back\n\nIt **leaves** the check-in.\n\n### The bottom Back\n\nIt goes back one step.\n\n## Video\n\nhttps://example.com/v\n");
  assert.equal(run(reviewPage, folder).status, 0);
  const page = readFileSync(join(folder, "publish", "blog.html"), "utf8");
  assert.match(page, />Copy as Markdown</);
  assert.match(page, />Copy as plain text</);
  assert.equal((page.match(/>Copy section</g) ?? []).length, 2);
  assert.ok(page.includes("# Two Back buttons\n\nWhich Back to use.\n\n### The top Back"), "Markdown copy is not the post");
  assert.ok(page.includes("It leaves the check-in."), "plain text keeps Markdown marks");
}));

test("an approved blog draft lands in the site repo as an unpublished post on its own branch", () => inVideo((folder, run, root) => {
  assert.equal(run(prepare, folder).status, 0);
  writeFileSync(join(folder, "publish", "blog.md"), "# Two Back buttons\n\n## Summary\n\nWhich Back to use.\n\n## Post\n\n### The top Back\n\nIt leaves.\n\n## Video\n\nhttps://example.com/v\n");
  const site = join(root, "site");
  mkdirSync(join(site, "src", "content", "posts"), { recursive: true });
  writeFileSync(join(site, "src", "content", "posts", "old.mdx"), "---\ntitle: Old\ndescription: d\npubDate: 2026-01-01\nauthor: Shawn\nimage:\n  url: x.webp\npublish: true\n---\n\nOld.\n");
  const g = (/** @type {string[]} */ ...a) => spawnSync("git", a, { cwd: site, encoding: "utf8" });
  g("init", "-q"); g("-c", "user.email=t@t", "-c", "user.name=t", "add", "."); g("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init");
  g("config", "user.email", "t@t"); g("config", "user.name", "t");
  const args = ["--repo", site, "--posts", "src/content/posts", "--example", "src/content/posts/old.mdx"];
  const refused = run(blogDest, folder, ...args);
  assert.equal(refused.status, 1, "an unapproved kit must be refused");
  assert.match(refused.stderr, /not approved/);
  fillCopy(folder);
  const copyFile = join(folder, "publish", "copy.md");
  writeFileSync(copyFile, readFileSync(copyFile, "utf8").replace("Approved: no", "Approved: 2026-12-17"));
  const r = run(blogDest, folder, ...args);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(g("branch", "--show-current").stdout.trim(), "blog/two-back-buttons");
  const post = readFileSync(join(site, "src", "content", "posts", "two-back-buttons.mdx"), "utf8");
  assert.match(post, /^title: "Two Back buttons"$/m);
  assert.match(post, /^author: Shawn$/m);
  assert.match(post, /^publish: false$/m);
  assert.ok(!post.includes("x.webp"), "the example's own image must not be copied");
  assert.match(post, /## The top Back/);
}));

test("an example that uses draft keeps draft: true", () => {
  const t = postText("---\ntitle: A\ndraft: false\n---\n", { title: "B", summary: "s", body: "x", date: "2026-12-17" });
  assert.match(t, /^draft: true$/m);
  assert.ok(!/publish:/.test(t));
});

test("a credit saved with its own Music: label is printed once", () => inVideo((folder, run) => {
  writeFileSync(join(folder, "music.json"), JSON.stringify({ credit: `Music: ${CREDIT}` }));
  assert.equal(run(prepare, folder).status, 0);
  const copy = readFileSync(join(folder, "publish", "copy.md"), "utf8");
  assert.ok(!copy.includes("Music: Music:"), "the label is doubled");
  assert.ok(copy.includes(`Music: ${CREDIT}`));
}));

const { xLength } = await import(new URL("../../plugins/onair/skills/prepare/scripts/prepare.mjs", import.meta.url).href);
const kit = (/** @type {Record<string, string>} */ o) => "# Post kit: t\n\n## YouTube\n\nTitle: t\n\n### Description\n\nd\n\n### Hashtags\n\n#Shorts\n" +
  (o.instagram === undefined ? "" : `\n## Instagram\n\n### Caption\n\n${o.instagram}\n\n### Hashtags\n\n${o.tags ?? "#a"}\n`) +
  "\n## LinkedIn and Facebook\n\n### Post\n\np\n\n## X, Threads and Bluesky\n\n### Post\n\n" + (o.x ?? "x") + "\n";

test("a platform section deleted on purpose is skipped, not reported missing", () => {
  assert.deepEqual(checkCopy(kit({})).problems, []);
  assert.ok(checkCopy(kit({ instagram: "c" }).replace("### Hashtags\n\n#a\n", "")).problems.some((p) => p.startsWith("Instagram: no Hashtags")));
});

test("a caption is measured with the hashtags the connector pastes after it", () => {
  const { problems } = checkCopy(kit({ instagram: "c".repeat(2195), tags: "#Topic #Video" }));
  assert.ok(problems.some((p) => p.startsWith("Instagram: Caption with hashtags is 2210 characters")), problems.join("\n"));
});

test("X counts a link as 23 characters and wide characters as 2", () => {
  assert.equal(xLength("a".repeat(260) + " https://x.co"), 284);
  assert.equal(xLength("日本"), 4);
  assert.ok(checkCopy(kit({ x: "a".repeat(260) + " https://x.co" })).problems.some((p) => p.startsWith("X: Post is 284")));
  assert.ok(!checkCopy(kit({ x: "a".repeat(280) })).problems.length);
});

test("a blog draft still waiting for its video link reaches the site, without the placeholder", () => inVideo((folder, run, root) => {
  assert.equal(run(prepare, folder).status, 0);
  writeFileSync(join(folder, "publish", "blog.md"), "# Two Back buttons\n\n## Summary\n\nWhich Back to use.\n\n## Post\n\n### The top Back\n\nIt leaves.\n\n## Video\n\n<!-- write: the video's link, once it is posted -->\n");
  fillCopy(folder);
  const copyFile = join(folder, "publish", "copy.md");
  writeFileSync(copyFile, readFileSync(copyFile, "utf8").replace("Approved: no", "Approved: 2026-12-17"));
  const site = join(root, "site");
  mkdirSync(join(site, "posts"), { recursive: true });
  writeFileSync(join(site, "posts", "old.md"), "---\ntitle: Old\npublish: true\n---\n\nOld.\n");
  const g = (/** @type {string[]} */ ...a) => spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: site, encoding: "utf8" });
  g("init", "-q"); g("add", "."); g("commit", "-qm", "init");
  spawnSync("git", ["config", "user.email", "t@t"], { cwd: site }); spawnSync("git", ["config", "user.name", "t"], { cwd: site });
  const r = run(blogDest, folder, "--repo", site, "--posts", "posts", "--example", "posts/old.md");
  assert.equal(r.status, 0, r.stderr);
  const post = readFileSync(join(site, "posts", "two-back-buttons.md"), "utf8");
  assert.ok(!post.includes("<!--") && !post.includes("Watch the video"), "the placeholder reached the post");
  writeFileSync(join(folder, "publish", "blog.md"), "# T\n\n## Summary\n\n<!-- write: one sentence -->\n\n## Post\n\nx\n");
  const refused = run(blogDest, folder, "--repo", site, "--posts", "posts", "--example", "posts/old.md", "--slug", "t2");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /write markers in its title, summary or post/);
}));

test("each OnAir script run through a symlinked folder still runs and prints its usage", () => {
  const dir = mkdtempSync(join(tmpdir(), "onair-link-"));
  try {
    const link = join(dir, "scripts");
    symlinkSync(fileURLToPath(new URL("../../plugins/onair/skills/prepare/scripts", import.meta.url)), link);
    for (const name of ["prepare.mjs", "review-page.mjs", "blog-destination.mjs"]) {
      const r = spawnSync(process.execPath, [join(link, name)], { encoding: "utf8" });
      assert.equal(r.status, 2, `${name} exited ${r.status} having done nothing`);
      assert.match(r.stderr, /usage:/, name);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
