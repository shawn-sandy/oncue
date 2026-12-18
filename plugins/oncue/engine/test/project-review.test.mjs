import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, rmSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { execFileSync } from "node:child_process";

import { review } from "../../skills/storyboard-editor/scripts/review.mjs";

test("project editing, exact stills and approval expiry", {timeout: 180000}, async t => {
  const { chromium } = await import("playwright").catch(() => ({}));
  if (!chromium && !process.env.ONCUE_REQUIRE_BROWSER) return t.skip("Playwright unavailable");
  const dir = mkdtempSync(join(tmpdir(), "oncue-browser-"));
  t.after(() => rmSync(dir, {recursive:true,force:true}));
  const file = join(dir,"short.json");
  cpSync(resolve(import.meta.dirname,"../examples/sample"),dir,{recursive:true});
  const source = readFileSync(file,"utf8");
  const original = JSON.parse(source);
  const cli = resolve(import.meta.dirname,"../dist/cli.js");
  const server = review(file,(cmd, path) => {
    assert.ok(["check","stills"].includes(cmd));
    return execFileSync(process.execPath,[cli,cmd,path],{encoding:"utf8"});
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(() => server.close());
  const browser = await chromium.launch({executablePath:process.env.ONCUE_CHROMIUM_PATH || undefined})
    .catch(error => {
      if (process.env.ONCUE_REQUIRE_BROWSER) throw error;
      t.skip(error.message);
    });
  if (!browser) return;
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => assert.fail(error.message));
  await page.goto(server.url);
  const status = text => page.locator("#status").filter({hasText:text}).waitFor({timeout:120000});
  await status("Loaded");
  const beats = page.locator("#beats button");
  assert.equal(await beats.count(),original.lines.length);
  for (const [i,line] of original.lines.entries()) {
    await beats.nth(i).click();
    const vo = page.getByLabel("Narration",{exact:true});
    assert.ok(await vo.isDisabled());
    assert.equal(await vo.inputValue(),line.vo);
  }
  await beats.first().click();
  const headline = page.getByLabel("scene / headline",{exact:true});
  const click = name => page.getByRole("button",{name,exact:true}).click();
  await headline.fill("");
  await click("Save draft");
  await status("Enter scene text");
  assert.equal(readFileSync(file,"utf8"), source);
  await headline.fill("A short explainer");
  await click("Save draft");
  await status("Saved");
  assert.equal(readFileSync(join(dir,readdirSync(dir).find(f=>f.endsWith(".bak"))),"utf8"),source);
  await page.reload();
  await status("Loaded");
  assert.equal(await headline.inputValue(),"A short explainer");
  assert.ok(await page.getByText(/Outdated/).isVisible());
  await click("Refresh preview");
  await status("Refreshed");
  for (let i=0; i<original.lines.length; i++) {
    await beats.nth(i).click();
    await page.locator("#preview img").evaluate(img => img.decode());
  }
  await click("Approve beats");
  await status("Approved");
  const record = JSON.parse(readFileSync(join(dir,".oncue-approval.json")));
  assert.equal(record.frames.length,original.lines.length);
  await beats.first().click();
  await headline.fill("Another edit");
  assert.ok(await page.getByText(/Outdated/).isVisible());
  assert.ok(await page.getByRole("button",{name:"Approve beats"}).isDisabled());
  await click("Save draft");
  await status("Saved");
  assert.ok(await page.getByText(/Outdated/).isVisible());
  assert.ok(!readdirSync(dir).includes(".oncue-approval.json"));
  original.lines[0].scene.headline = "Another edit";
  assert.deepEqual(JSON.parse(readFileSync(file)),original);
});
