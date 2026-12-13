// @ts-check
/**
 * The music skill's Openverse search (skills/music/scripts/openverse.mjs): which tracks are offered and how they are
 * credited. These run offline on recorded-shape results; the live API is not called.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { creditLine, pickTracks, searchUrl, videoSeconds } from "../../skills/music/scripts/openverse.mjs";

/** @param {Partial<import("../../skills/music/scripts/openverse.mjs").Hit>} over */
const hit = (over) => ({
  id: "00000000-0000-0000-0000-000000000001", title: "Morning Lift", creator: "Ana", license: "by", license_version: "4.0",
  license_url: "https://creativecommons.org/licenses/by/4.0/", url: "https://cdn.example/a.mp3",
  foreign_landing_url: "https://www.jamendo.com/track/1", duration: 120000, filetype: "mp3", source: "jamendo", mature: false, ...over,
});

test("the search asks for music under CC0 or CC BY only, with mature results off", () => {
  const u = new URL(searchUrl("upbeat electronic"));
  assert.equal(u.origin + u.pathname, "https://api.openverse.org/v1/audio/");
  assert.equal(u.searchParams.get("q"), "upbeat electronic");
  assert.equal(u.searchParams.get("category"), "music");
  assert.equal(u.searchParams.get("license"), "cc0,by");
  assert.equal(u.searchParams.get("mature"), "false");
});

test("tracks shorter than the video, without a file, mature or under another license are never offered", () => {
  const hits = [
    hit({ id: "short", duration: 30000 }),
    hit({ id: "nd", license: "by-nd" }),
    hit({ id: "nc", license: "by-nc" }),
    hit({ id: "sa", license: "by-sa" }),
    hit({ id: "nofile", url: null }),
    hit({ id: "mature", mature: true }),
    hit({ id: "unknown-length", duration: null }),
    hit({ id: "ok-by" }),
    hit({ id: "ok-cc0", license: "cc0", license_version: "1.0" }),
  ];
  assert.deepEqual(pickTracks(hits, 75).map((t) => t.id), ["ok-by", "ok-cc0"]);
});

test("at most three by default, in Openverse's order, with seconds rounded", () => {
  const hits = ["a", "b", "c", "d"].map((id, i) => hit({ id, duration: 90500 + i }));
  const picked = pickTracks(hits, 75);
  assert.deepEqual(picked.map((t) => t.id), ["a", "b", "c"]);
  assert.equal(picked[0]?.seconds, 91);
  assert.equal(picked[0]?.license, "CC BY 4.0");
  assert.equal(picked[0]?.page, "https://www.jamendo.com/track/1");
});

test("the credit line names the track, creator, license and where it came from", () => {
  assert.equal(creditLine(hit({})), 'Music: "Morning Lift" by Ana, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), via https://www.jamendo.com/track/1');
  assert.match(creditLine(hit({ license: "cc0", license_version: "1.0", creator: null })), /^Music: "Morning Lift", CC0 1\.0 /);
});

test("the video length comes from --seconds or the project's timeline", () => {
  assert.equal(videoSeconds("75", undefined), 75);
  assert.throws(() => videoSeconds("", undefined), /--seconds must be a positive number/);
  assert.throws(() => videoSeconds("-3", undefined), /--seconds must be a positive number/);
  const dir = mkdtempSync(join(tmpdir(), "oncue-music-search-"));
  try {
    assert.throws(() => videoSeconds(undefined, dir), /run stills first/);
    mkdirSync(join(dir, "build"));
    writeFileSync(join(dir, "build", "timeline.json"), JSON.stringify({ duration: 80.8 }));
    assert.equal(videoSeconds(undefined, dir), 80.8);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
