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
