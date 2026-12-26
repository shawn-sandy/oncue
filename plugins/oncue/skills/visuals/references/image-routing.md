# Select an image tool before any estimate, upload or generation

Apply to cover, illustrate and visuals, including revisions. Keep ElevenLabs for narration. A voice connection grants no image permission. Setup, storyboard review and preview refresh never generate images.

## Drawn or generated

Decide this from what the picture shows, before choosing a tool:

- **Inanimate objects and graphics only** (things, shapes, diagrams, icons): you may draw it yourself as SVG. It needs no paid tool and works offline. The visuals skill's [Truth rules](../SKILL.md#2-truth-rules) still apply, so a supplied logo is placed, never redrawn.
- **Any person, animal or character** (a figure, face, hands or paws, even small, stylised or in the background): never draw it yourself; hand-drawn living things come out badly. Use an image-generation engine by the steps below, or the person's own picture.

With no engine available, the spend refused or the budget used up, do not fall back to drawing it. Ask for a supplied picture, or offer a version with no living things, and wait. Draw a living thing yourself only when the person asks for that after hearing it will look worse.

**A story cover's art** has its own question, ElevenLabs or Opus 5.6, with a recommendation: follow [who makes the cover's picture](../../cover/references/art-makers.md) first. It counts as the explicit provider in step 2 below.

1. Distinguish placement, generation and reference editing. Copy supplied pictures unchanged for placement. For edits inspect the actual reference, confirm what to preserve and pass it as image input. If it is missing, request it. Never replace an edit with a text-only generation.
2. Honor an explicit image provider first. Otherwise apply [host image defaults](../../setup/SKILL.md#image-tool-defaults). Discover the tools in this session and verify support for the requested operation separately. On another host without a choice, ask. If the selected operation is unavailable or fails, state the limitation and ask which provider to use or offer a supplied file. Stop. Never silently switch to ElevenLabs, a CLI or an API key.
3. Name the selected tool and any known cost or limits. Ask before spending credits and respect the agreed budget including retries. Only for explicitly selected ElevenLabs use creative_generate_image with estimate_only before generation, keep one flow, then use creative_get_generations and download the chosen full_res_url. For other tools use their native result. Never call a separate service to estimate built-in work.
4. Show the result for selection. Save the chosen PNG or JPEG under a new versioned name in images/ beside this video's spec or cover. Verify it opens before updating the relative path. Preserve the original, shared brand files and earlier takes. If file access is missing, supply the download and report placement pending. Record the source and operation, then validate and refresh affected stills.

For a dry run with Node, import imageRoute from ../scripts/image-route.mjs and pass host, operation (place, generate or edit), optional provider and available (provider names mapped to supported operations, using builtin for the host tool). Confirm means seek authorization. The helper makes no tool calls.
