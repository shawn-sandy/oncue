// @ts-check
// Run: node --test scripts/test/series.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { washPlan } from "../../plugins/oncue/skills/series/scripts/wash.mjs";

const scripts = fileURLToPath(new URL("../../plugins/oncue/skills/series/scripts/", import.meta.url));
const guideCli = join(scripts, "guide.mjs");
const washCli = join(scripts, "wash.mjs");

const brand = {
  name: "OnCue",
  colors: { ground: "#ffffff", ink: "#000000", accent: "#c7342b", card: "#f0f0f0", panel: "#fcebe9" },
  fonts: { sans: "dm-sans", mono: "dm-mono" },
  art: { style: "print", notes: "Flat, bold graphic poster in rust, black and white." },
};
const theme = { radius: "soft", stroke: "hairline", transition: "3d" };
const short = {
  title: "Promo",
  format: { width: 1080, height: 1920 },
  brand,
  theme,
  lines: [
    { vo: "A developer had a problem.", scene: { kind: "hook", headline: "Built on cue", storyCover: "cover.json" } },
    { vo: "So he built a fix.", scene: { kind: "steps", title: "Steps", steps: [] } },
    { vo: "Get it on GitHub.", scene: { kind: "cta", title: "Try it" } },
  ],
};
const cover = {
  style: "cinematic",
  title: "Built {on cue}",
  kicker: "The OnCue story",
  tagline: "One line.",
  cta: "Watch the Short",
  formats: ["9:16", "16:9"],
  art: { src: "images/cover-art.png", alt: "A desk at night.", focus: [0.72, 0.4] },
  motion: { move: "in", amount: "subtle", seconds: 6 },
};
const foley = { preset: "lively", kit: { whoosh: { file: "foley/whoosh.wav", gain: -10, sound: "swish/soft" }, tick: { file: "foley/tick.wav", gain: -12, sound: "tick/key" } } };
const music = { id: "0b6c3f9e-2a1d-4c5e-9f00-1234567890ab", page: "https://freemusicarchive.org/track/corporate-upbeat", title: "The Corporate Upbeat", creator: "Soundrider/Dope", license: "by 3.0", credit: "Music: \"The Corporate Upbeat\" by Soundrider/Dope, CC BY 3.0" };
// The form new-project's NOTES.md template writes: a list item.
const notes = "# Notes\n\n- Voice and model: Luke (XwoZPZxbynR76suxXMHd), eleven_v4\n- Chosen take: 2\n";

/** @param {Record<string, unknown>} files */
function workspace(files) {
  const root = mkdtempSync(join(tmpdir(), "series-"));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), typeof body === "string" ? body : JSON.stringify(body, null, 2));
  }
  return root;
}

/** @param {string[]} args */
const run = (cli, args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

const video = "projects/oncue/videos/005-s-oncue-promo";

test("init copies every value from the reference video's files, unchanged", () => {
  const root = workspace({
    [`${video}/short.json`]: short,
    [`${video}/cover.json`]: cover,
    [`${video}/foley.json`]: foley,
    [`${video}/music.json`]: music,
    [`${video}/NOTES.md`]: notes,
    [`${video}/story.md`]: "---\npurpose: promote\ntone: energetic\nshape: story-driven-promo\n---\n\nStory.",
  });
  try {
    const r = run(guideCli, ["init", join(root, video), "--name", "Built on cue"]);
    assert.equal(r.status, 0, r.stderr);
    const file = join(root, "projects/oncue/series/built-on-cue.md");
    assert.ok(existsSync(file), "guide not written at projects/<project>/series/<slug>.md");
    const guide = readFileSync(file, "utf8");
    assert.match(guide, /^# Built on cue\n/);
    assert.match(guide, /^Reference: videos\/005-s-oncue-promo$/m);
    // Brand and theme are copied as JSON, so the whole objects must parse back equal.
    const blocks = [...guide.matchAll(/```json\n([\s\S]*?)\n```/g)].map((m) => JSON.parse(m[1]));
    assert.ok(blocks.some((b) => JSON.stringify(b) === JSON.stringify({ format: short.format, brand, theme })), "format, brand and theme not copied whole");
    assert.ok(blocks.some((b) => JSON.stringify(b) === JSON.stringify(brand.art)), "brand.art not copied");
    for (const value of ["The OnCue story", "Watch the Short", music.id, music.page, "cinematic", "swish/soft", "-10", "tick/key", "-12", "lively", music.credit, "Luke (XwoZPZxbynR76suxXMHd), eleven_v4", "purpose: promote", "tone: energetic", "hook, steps, cta"]) {
      assert.ok(guide.includes(value), `guide is missing ${value}`);
    }
    assert.ok(!guide.includes("images/cover-art.png"), "the reference's art file must not be carried into the guide");
    // A new picture has its subject somewhere else, so the reference's focus must not be carried either.
    assert.ok(!guide.includes("0.72"), "the reference's art.focus was carried into the guide");
    assert.ok(!guide.includes("Not recorded"), "every file was present");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("init writes Not recorded for a missing file and never overwrites a guide", () => {
  // An empty "- Voice and model:" line, as the template leaves it, is not a recorded voice.
  const root = workspace({ [`${video}/short.json`]: short, [`${video}/NOTES.md`]: "# Notes\n\n- Voice and model:\n" });
  try {
    const first = run(guideCli, ["init", join(root, video), "--name", "Built on cue"]);
    assert.equal(first.status, 0, first.stderr);
    const file = join(root, "projects/oncue/series/built-on-cue.md");
    const guide = readFileSync(file, "utf8");
    for (const section of ["## Cover", "## Voice", "## Sound effects", "## Music"]) {
      const body = guide.split(section)[1]?.split("\n## ")[0] ?? "";
      assert.match(body, /Not recorded/, `${section} does not say Not recorded`);
    }
    assert.ok(!/undefined|NaN/.test(guide), "a missing value leaked into the guide");
    writeFileSync(file, "edited by hand");
    const second = run(guideCli, ["init", join(root, video), "--name", "Built on cue"]);
    assert.equal(second.status, 1);
    assert.equal(readFileSync(file, "utf8"), "edited by hand", "an existing guide was overwritten");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("find goes ahead on one match and lists every series on several or none", () => {
  const root = workspace({
    "projects/oncue/series/built-on-cue.md": "# Built on cue\n\nReference: videos/005-s-oncue-promo\n",
    "projects/oncue/series/quick-tips.md": "# Quick tips\n\nReference: videos/006-s-tip\n",
    "projects/gleaner/SERIES.md": "# Gleaner how-to: series guide\n\nReference: scripts/001\n",
    "projects/other/series/quick-tips-extra.md": "# Quick tips extra\n",
    // No heading of its own: a "# " line inside a code fence is not its name.
    "projects/other/series/fenced.md": "Notes\n\n```bash\n# c\n```\n",
  });
  try {
    for (const [asked, file] of [["built on cue", "projects/oncue/series/built-on-cue.md"], ["BUILT-ON-CUE", "projects/oncue/series/built-on-cue.md"], ["gleaner how-to", "projects/gleaner/SERIES.md"], ["gleaner", "projects/gleaner/SERIES.md"]]) {
      const r = run(guideCli, ["find", root, asked]);
      assert.equal(r.status, 0, `${asked}: ${r.stderr}${r.stdout}`);
      assert.equal(JSON.parse(r.stdout).file, join(root, file), asked);
    }
    // An exact name wins over guides whose names only contain it.
    const exact = run(guideCli, ["find", root, "quick tips"]);
    assert.equal(exact.status, 0, exact.stdout);
    assert.equal(JSON.parse(exact.stdout).file, join(root, "projects/oncue/series/quick-tips.md"));
    for (const asked of ["quick", "nothing like it"]) {
      const r = run(guideCli, ["find", root, asked]);
      assert.equal(r.status, 3, `${asked} must not pick one`);
      const listed = JSON.parse(r.stdout).series.map((/** @type {{name: string}} */ s) => s.name).sort();
      assert.deepEqual(listed, ["Built on cue", "Gleaner how-to: series guide", "Quick tips", "Quick tips extra", "fenced"], asked);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("with --out, Reference resolves from the guide's project to the video", () => {
  const root = workspace({
    "elsewhere/standalone/short.json": short,
    "ws/projects/demo/videos/001-s-a/short.json": short,
  });
  try {
    const cases = [
      // Outside the project: an absolute path, since a relative one would climb out of the workspace.
      ["elsewhere/standalone", "ws/projects/demo/series/example.md", join(root, "elsewhere/standalone")],
      // Inside the project, guide in series/: relative to the project folder.
      ["ws/projects/demo/videos/001-s-a", "ws/projects/demo/series/one.md", "videos/001-s-a"],
      // A project-level SERIES.md: relative to its own folder.
      ["ws/projects/demo/videos/001-s-a", "ws/projects/demo/SERIES.md", "videos/001-s-a"],
    ];
    for (const [videoDir, out, want] of cases) {
      const r = run(guideCli, ["init", join(root, videoDir), "--name", "Example", "--out", join(root, out)]);
      assert.equal(r.status, 0, r.stderr);
      const ref = readFileSync(join(root, out), "utf8").match(/^Reference: (.+)$/m)?.[1];
      assert.equal(ref, want, out);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a name with no letters or digits is refused with a reason", () => {
  const root = workspace({ [`${video}/short.json`]: short });
  try {
    const r = run(guideCli, ["init", join(root, video), "--name", "!!!"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /name/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("washPlan crops around the cover's focus and fades in when beat 2 starts", () => {
  const tall = washPlan({ width: 1080, height: 1920, focus: [0.72, 0.4], start: 6.28, strength: 0.07 });
  // 0.72 of 1920 centres the crop at 842, past the last start that fits (1920 - 1080 = 840).
  assert.deepEqual([tall.size, tall.x, tall.y], [1920, 840, 0]);
  assert.equal(tall.start, 6.28);
  assert.equal(washPlan({ width: 1080, height: 1920, focus: [0.6, 0.5], start: 1, strength: 0.07 }).x, 612, "an unclamped focus centres the crop");
  assert.match(tall.filter, /255-\(255-val\)\*0\.07/);
  assert.match(tall.filter, /fade=t=in:st=6\.28:d=0\.5:color=white/);
  assert.equal(washPlan({ width: 1080, height: 1920, focus: [0, 0.5], start: 1, strength: 0.07 }).x, 0, "left edge clamps");
  assert.equal(washPlan({ width: 1080, height: 1920, focus: [1, 0.5], start: 1, strength: 0.07 }).x, 840, "right edge clamps");
  const wide = washPlan({ width: 1920, height: 1080, focus: [0.72, 0.4], start: 1, strength: 0.07 });
  assert.deepEqual([wide.x, wide.y], [0, 228], "16:9 crops vertically");
  // Art that is not square is filled to the square without stretching, then cropped.
  assert.match(tall.filter, /scale=1920:1920:force_original_aspect_ratio=increase,crop=1920:1920,crop=1080:1920:840:0/);
  assert.throws(() => washPlan({ width: 1080, height: 1920, focus: [0.5, 0.5], start: 1, strength: 0 }), /strength/);
  assert.throws(() => washPlan({ width: 1080, height: 1920, focus: [0.5, 0.5], start: 1, strength: 0.9 }), /strength/);
});

test("wash runs end to end through ffmpeg and refuses to overwrite", (t) => {
  const probe = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  if (probe.error) return t.skip(`ffmpeg not on PATH: ${probe.error.message}`);
  const root = workspace({
    "v/short.json": { ...short, format: { width: 320, height: 568 } },
    "v/cover.json": cover,
    "v/build/timeline.json": { lead: 0, tail: 0, duration: 2, scenes: [{ start: 0, end: 1, cues: {} }, { start: 1, end: 2, cues: {} }], warnings: [] },
  });
  try {
    const v = join(root, "v");
    mkdirSync(join(v, "images"));
    // A dark square plate and a 2 s white clip with a tone, so the wash darkens frames after beat 2 starts.
    const mk = (/** @type {string[]} */ a) => spawnSync("ffmpeg", ["-y", "-v", "error", ...a], { encoding: "utf8" });
    assert.equal(mk(["-f", "lavfi", "-i", "color=c=black:s=600x600", "-frames:v", "1", join(v, "images/cover-art.png")]).status, 0);
    assert.equal(mk(["-f", "lavfi", "-i", "color=c=white:s=320x568:r=30:d=2", "-f", "lavfi", "-i", "sine=d=2", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", join(v, "build/clean.mp4")]).status, 0);
    const r = run(washCli, [v, "--strength", "0.5"]);
    assert.equal(r.status, 0, r.stderr);
    const out = join(v, "short.mp4");
    assert.ok(existsSync(out) && statSync(out).size > 0, "short.mp4 not written");
    /** Mean luma of one frame at `at` seconds. @param {number} at */
    const luma = (at) => {
      const p = spawnSync("ffmpeg", ["-v", "error", "-ss", String(at), "-i", out, "-frames:v", "1", "-vf", "scale=1:1,format=gray", "-f", "rawvideo", "-"], { encoding: "buffer" });
      return p.stdout[0] ?? -1;
    };
    assert.ok(luma(0.2) > 230, `before beat 2 the frame should stay white (got ${luma(0.2)})`);
    assert.ok(luma(1.8) < 180, `after beat 2 the wash should darken the frame (got ${luma(1.8)})`);
    const audio = spawnSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", out], { encoding: "utf8" });
    assert.match(audio.stdout, /audio/, "audio was dropped");
    const again = run(washCli, [v, "--strength", "0.5"]);
    assert.equal(again.status, 1, "an existing output was overwritten");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
