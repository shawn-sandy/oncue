import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, writeFileSync, readFileSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkEdit, review } from "../../plugins/oncue/skills/storyboard-editor/scripts/review.mjs";

const spec = {
  brand:{logo:"../../assets/logo.png"},
  lines:[{vo:"One",motion:"Keep",scene:{kind:"hook",headline:"Start",storyCover:"cover.json"}},
    {vo:"Two",scene:{kind:"steps",title:"Next",steps:[{title:"Nested"}]}}]
};
for (const [name,edit] of Object.entries({
  narration: s => s.lines[0].vo = "Changed",
  order: s => s.lines.reverse(),
  path: s => s.brand.logo = "new.png",
  nested: s => s.lines[1].scene.steps[0].title = "Different",
  unknown: s => delete s.lines[0].motion,
  cover: s => s.lines[0].scene.storyCover = "other.json"
})) test("lock " + name, () => {
  const candidate = structuredClone(spec);
  edit(candidate);
  assert.throws(() => checkEdit(spec,candidate));
});

test("reject foreign origin, missing stills, failed validation and stale edits", async t => {
  const dir = mkdtempSync(join(tmpdir(),"review-"));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const file = join(dir,"short.json");
  writeFileSync(file,JSON.stringify(spec));
  const server = review(file, cmd => {
    if (cmd === "check") throw Error("invalid scene");
    return "";
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  const post = (op,data={},origin=new URL(server.url).origin) => fetch(server.url+op,{
    method:"POST", headers:{origin,"content-type":"application/json"},body:JSON.stringify(data)
  });
  assert.equal((await post("load",{},"https://example.org")).status,403);
  const state = await (await post("load")).json();
  state.spec.lines[0].scene.headline = "Edit";
  for (const op of ["save","refresh","approve"]) assert.equal((await post(op,state)).status,409);
  assert.equal(readFileSync(file,"utf8"), JSON.stringify(spec));
  assert.deepEqual(readdirSync(dir),["short.json"]);
  writeFileSync(file,JSON.stringify(spec)+"\n");
  assert.match((await (await post("save",state)).json()).error,/Source changed/);
});
