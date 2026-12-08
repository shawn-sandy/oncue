// @ts-check
/** Parallel capture: frames drawn on several pages must still reach ffmpeg in frame order. */
import { test } from "node:test";
import assert from "node:assert/strict";
import capture from "../dist/capture.js";

/** Fake pages that finish out of order and record overlap, so a page drawing two frames at once fails. */
function fakePages(n) {
  const busy = new Array(n).fill(false);
  const used = new Array(n).fill(0);
  const shoot = async (/** @type {number} */ page, /** @type {number} */ frame) => {
    assert.equal(busy[page], false, `page ${page} asked for frame ${frame} while still drawing`);
    busy[page] = true;
    used[page]++;
    await new Promise((r) => setTimeout(r, (frame * 7) % 5)); // later frames often finish first
    busy[page] = false;
    return frame;
  };
  return { shoot, used };
}

for (const pages of [1, 3, 4]) {
  test(`captureInOrder writes 10 frames in order across ${pages} page(s)`, async () => {
    const { shoot, used } = fakePages(pages);
    /** @type {number[]} */
    const written = [];
    await capture.captureInOrder(10, pages, shoot, async (frame) => { written.push(frame); });
    assert.deepEqual(written, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.ok(used.every((u) => u > 0), `every page should draw: ${used}`);
  });
}

test("capturePages reads ONCUE_CAPTURE_PAGES and rejects bad values", () => {
  assert.equal(capture.capturePages({ ONCUE_CAPTURE_PAGES: "3" }), 3);
  assert.equal(capture.capturePages({ ONCUE_CAPTURE_PAGES: "1" }), 1);
  for (const bad of ["0", "-2", "2.5", "abc", "99", "0x3", "0b11", "1e1", " 3 ", "+3"]) {
    assert.throws(() => capture.capturePages({ ONCUE_CAPTURE_PAGES: bad }), /ONCUE_CAPTURE_PAGES/, bad);
  }
  const fallback = capture.capturePages({});
  assert.ok(Number.isInteger(fallback) && fallback >= 1 && fallback <= 16, String(fallback));
});
