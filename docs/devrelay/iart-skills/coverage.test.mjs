// @ts-check
// Proves every iArt skill in the 19 packs has exactly one verdict in the lane docs.
// Run: node --test docs/devrelay/iart-skills/coverage.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// COVERAGE_DIR lets the "remove a row and watch it fail" check run on a scratch copy.
const dir = process.env.COVERAGE_DIR ?? dirname(fileURLToPath(import.meta.url));

const LANES = [
  "motion-recheck",
  "short-form",
  "explainer-data",
  "design-craft",
  "commerce-web",
];
const VERDICTS = [
  "use",
  "port-feature",
  "port-rule",
  "port-reference",
  "blocked",
  "skip",
];
const NEEDS_EVIDENCE = new Set([
  "use",
  "port-feature",
  "port-rule",
  "port-reference",
]);

/** Pack to skills. `lower-thirds` is in two packs, so the key is pack/skill. */
const EXPECTED = {
  "motion-skills": [
    "animation-principles",
    "motion-art-direction",
    "chart-animation",
    "lower-thirds",
    "explainer-video",
    "repo-launch-video",
    "animated-infographic",
    "talking-head-b-roll",
    "remotion-video",
    "javascript-animation",
  ],
  "generative-illustration-skills": ["generative-illustration"],
  "tiktok-video-skills": [
    "short-form-video",
    "caption-animation",
    "countdown-video",
    "lower-thirds",
  ],
  "text-message-video-skills": ["text-message-animation"],
  "youtube-video-skills": ["audiogram", "youtube-intro-outro"],
  "kinetic-typography-skills": ["kinetic-typography"],
  "data-animation-skills": ["presentation-video"],
  "explainer-video-skills": [
    "wrapped-video",
    "diagram-animation",
    "whiteboard-animation",
    "isometric-animation",
  ],
  "map-animation-skills": ["map-animation"],
  "manim-skills": ["manim"],
  "motion-design-skills": [
    "color-motion",
    "shot-composition",
    "after-effects",
    "beat-sync-editing",
    "logo-animation",
    "motion-background",
  ],
  "freelance-motion-skills": [
    "creative-brief",
    "motion-pricing",
    "client-revisions",
    "video-delivery-specs",
    "brand-motion-guidelines",
  ],
  "webgl-animation-skills": [
    "shader-glsl",
    "threejs-animation",
    "particle-system",
  ],
  "javascript-animation-skills": ["soundtrack"],
  "ecommerce-video-skills": [
    "product-demo-video",
    "promo-video",
    "photo-slideshow",
  ],
  "ad-video-skills": ["ad-creative-video", "launch-video", "testimonial-video"],
  "web-animation-skills": [
    "gsap-web",
    "60fps-animation",
    "page-transition-animation",
    "accessible-animation",
    "micro-interaction",
    "glassmorphism",
    "svg-animation",
    "lottie-animation",
    "ascii-animation",
  ],
  "talking-head-skills": ["talking-head"],
};
const expectedKeys = Object.entries(EXPECTED).flatMap(([pack, skills]) =>
  skills.map((s) => `${pack}/${s}`),
);

/** @returns {{lane: string, skill: string, pack: string, licence: string, verdict: string, evidence: string}[]} */
function rows() {
  return LANES.flatMap((lane) =>
    readFileSync(join(dir, `${lane}.md`), "utf8")
      .split("\n")
      .filter((line) => line.startsWith("|"))
      .map((line) =>
        line
          .split("|")
          .slice(1, -1)
          .map((cell) => cell.trim()),
      )
      .filter((cells) => cells[0] !== "Skill" && !/^-+$/.test(cells[0] ?? ""))
      .map((cells) => ({
        lane,
        skill: cells[0] ?? "",
        pack: cells[1] ?? "",
        licence: cells[2] ?? "",
        verdict: cells[3] ?? "",
        evidence: cells[6] ?? "",
      })),
  );
}

test("the plan expects 57 skills", () => {
  assert.equal(expectedKeys.length, 57);
});

test("each pack and skill pair appears exactly once", () => {
  const seen = rows()
    .map((r) => `${r.pack}/${r.skill}`)
    .sort();
  assert.deepEqual(seen, [...expectedKeys].sort());
});

test("each verdict is one of the six", () => {
  for (const r of rows())
    assert.ok(
      VERDICTS.includes(r.verdict),
      `${r.lane}: ${r.skill} has verdict "${r.verdict}"`,
    );
});

test("each use or port row is MIT-licensed", () => {
  for (const r of rows().filter((r) => NEEDS_EVIDENCE.has(r.verdict)))
    assert.ok(
      r.licence.startsWith("MIT"),
      `${r.lane}: ${r.skill} licence is "${r.licence}"`,
    );
});

test("each use or port row links evidence files that exist", () => {
  for (const r of rows().filter((r) => NEEDS_EVIDENCE.has(r.verdict))) {
    const links = [...r.evidence.matchAll(/\]\(([^)]+)\)/g)].map(
      (m) => m[1] ?? "",
    );
    assert.ok(links.length > 0, `${r.lane}: ${r.skill} links no evidence`);
    for (const link of links)
      assert.ok(
        existsSync(join(dir, link)),
        `${r.lane}: ${r.skill} evidence missing: ${link}`,
      );
  }
});

test("the roadmap's verdict counts match the lane docs", () => {
  const roadmap = readFileSync(join(dir, "roadmap.md"), "utf8");
  for (const verdict of VERDICTS) {
    const cell = roadmap.match(
      new RegExp(`^\\| \`${verdict}\` +\\| (\\d+) `, "m"),
    );
    assert.ok(cell, `roadmap.md has no count row for ${verdict}`);
    assert.equal(
      Number(cell[1]),
      rows().filter((r) => r.verdict === verdict).length,
      `${verdict} count`,
    );
  }
});
