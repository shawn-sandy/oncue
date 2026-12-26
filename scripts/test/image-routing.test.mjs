import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { imageRoute } from "../../plugins/oncue/skills/visuals/scripts/image-route.mjs";

for (const host of ["ChatGPT", "Codex"]) {
  for (const operation of ["generate", "edit"]) {
    test(host + " " + operation, () => {
      const available = {builtin: [operation], ElevenLabs: [operation]};
      const route = provider => imageRoute({host, operation, provider, available});
      assert.deepEqual(route(), {action: "confirm", provider: "builtin", operation});
      assert.equal(route("ElevenLabs").provider, "ElevenLabs");
      assert.equal(route("missing").action, "ask");
      available.builtin = [operation === "edit" ? "generate" : "edit"];
      assert.equal(route().action, "ask");
      delete available.builtin;
      assert.equal(route().action, "ask");
    });
  }
}
test("placement and unsupported hosts", () => {
  assert.equal(imageRoute({operation: "place"}).action, "copy");
  assert.equal(imageRoute({host: "unknown", operation: "generate"}).action, "ask");
  assert.throws(() => imageRoute({operation: "narrate"}));
});
for (const skill of ["cover", "illustrate", "visuals"]) {
  test(skill + " delegates provider selection", () => {
    const guide = readFileSync(new URL("../../plugins/oncue/skills/" + skill + "/SKILL.md", import.meta.url), "utf8");
    assert.match(guide, /references\/image-routing\.md/);
    assert.doesNotMatch(guide, /creative_generate_image|creative_get_generations/);
  });
}
// Every place the model draws by hand must point at the no-hand-drawn-people rule.
for (const file of ["cover/SKILL.md", "visuals/SKILL.md", "storyboard/references/spec.md"]) {
  test(file + " links the drawn-or-generated rule", () => {
    const text = readFileSync(new URL("../../plugins/oncue/skills/" + file, import.meta.url), "utf8");
    assert.match(text, /image-routing\.md#drawn-or-generated/);
  });
}
/** @param {string} path */
const skillText = (path) => readFileSync(new URL("../../plugins/oncue/skills/" + path, import.meta.url), "utf8");
test("cover asks who makes the picture and keeps the choices in one list", () => {
  const makers = skillText("cover/references/art-makers.md");
  for (const maker of ["ElevenLabs", "Opus 5.6", "Your own photo"]) {
    assert.ok(makers.includes(`| ${maker} |`), `${maker} has no row in the list`);
    assert.ok(makers.includes(`### ${maker}\n`), `${maker} does not say how it runs`);
  }
  assert.match(makers, /Never start a helper for it/);
  assert.match(makers, /never switches the session's model/);
  assert.match(skillText("cover/SKILL.md"), /references\/art-makers\.md/);
  assert.match(skillText("director/SKILL.md"), /\| Cover picture \|/);
});
test("the drawing handoff carries no story, conversation or skill text", () => {
  const handoff = /```text\n([\s\S]*?)```/.exec(skillText("cover/references/art-makers.md"))?.[1] ?? "";
  assert.ok(handoff.length > 0 && handoff.length < 1500, `handoff is ${handoff.length} characters`);
  assert.doesNotMatch(handoff, /story\.md|SKILL\.md|short\.json/);
});
