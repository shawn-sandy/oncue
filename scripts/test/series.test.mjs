// @ts-check
// Run: node --test scripts/test/series.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scripts = fileURLToPath(new URL("../../plugins/oncue/skills/series/scripts/", import.meta.url));
const guideCli = join(scripts, "guide.mjs");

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

test("the guide records the reference's theme.wash, or asks for one", () => {
  for (const [wash, expect] of [["faint", /theme\.wash` "faint", in the Look above/], [undefined, /To be written with the person\. `theme\.wash` "none", "faint" \(7%\) or "light" \(12%\)/]]) {
    const root = workspace({ [`${video}/short.json`]: { ...short, theme: wash ? { ...theme, wash } : theme }, [`${video}/cover.json`]: cover });
    try {
      const r = run(guideCli, ["init", join(root, video), "--name", "Built on cue"]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(readFileSync(join(root, "projects/oncue/series/built-on-cue.md"), "utf8"), expect);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
});

test("list counts each series' episodes, two series in one project kept apart; of finds a video's series", () => {
  const guide = (name, ref) => `# ${name}\n\nReference: ${ref}\n`;
  const story = (series) => `---\ntitle: x\n${series ? `series: ${series}\n` : ""}status: draft\n---\n\n# x\n`;
  const root = workspace({
    "projects/oncue/series/built-on-cue.md": guide("Built on cue", "videos/001-s-ref"),
    "projects/oncue/series/volunteer-basics.md": guide("Volunteer Basics", "videos/010-s-vb"),
    "projects/oncue/videos/001-s-ref/story.md": story(""),
    "projects/oncue/videos/002-s-next/story.md": story("Built on cue"),
    "projects/oncue/videos/003-s-again/story.md": story("built-on-cue"),
    "projects/oncue/videos/010-s-vb/story.md": story("Volunteer Basics"),
    "projects/oncue/videos/011-s-vb2/story.md": story("Volunteer Basics"),
    "projects/oncue/videos/020-s-oneoff/story.md": story(""),
  });
  try {
    const r = run(guideCli, ["list", root]);
    assert.equal(r.status, 0, r.stderr);
    const all = JSON.parse(r.stdout);
    assert.deepEqual(all.map((s) => [s.name, s.episodes]), [["Built on cue", 3], ["Volunteer Basics", 2]]);
    assert.ok(all[0].reference.endsWith("001-s-ref"));

    const of = (v) => run(guideCli, ["of", join(root, "projects/oncue/videos", v)]);
    for (const [v, name] of [["011-s-vb2", "Volunteer Basics"], ["001-s-ref", "Built on cue"], ["003-s-again", "Built on cue"]]) {
      const o = of(v);
      assert.equal(o.status, 0, `${v}: ${o.stderr}`);
      assert.equal(JSON.parse(o.stdout).series.name, name);
    }
    const none = of("020-s-oneoff");
    assert.equal(none.status, 3);
    assert.deepEqual(JSON.parse(none.stdout), { series: null });
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("list prints an empty array for a workspace with no series", () => {
  const root = workspace({ "projects/oncue/videos/001-s-a/story.md": "---\ntitle: a\n---\n" });
  try {
    const r = run(guideCli, ["list", root]);
    assert.equal(r.status, 0);
    assert.deepEqual(JSON.parse(r.stdout), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an episode of a series counts only for that series, not one whose name contains it", () => {
  const root = workspace({
    "projects/p/series/basics.md": "# Basics\n\nReference: videos/001-s-a\n",
    "projects/p/series/basics-advanced.md": "# Basics Advanced\n\nReference: videos/009-s-z\n",
    "projects/p/videos/001-s-a/story.md": "---\ntitle: a\n---\n",
    "projects/p/videos/002-s-b/story.md": "---\ntitle: b\nseries: Basics\n---\n",
    "projects/p/videos/009-s-z/story.md": "---\ntitle: z\n---\n",
  });
  try {
    const all = JSON.parse(run(guideCli, ["list", root]).stdout);
    assert.deepEqual(all.map((s) => [s.name, s.episodes]).sort(), [["Basics Advanced", 1], ["Basics", 2]]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
