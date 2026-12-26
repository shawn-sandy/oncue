# Who makes the cover's picture

One question per cover, asked after the shot is agreed (section 3 of the [cover skill](../SKILL.md)) and before any art is made. The answer decides who makes the art plate; the words, layout and motion are the engine's either way.

## The makers

To add a maker, add one row here and one section under How each one runs. Nothing else in the skill lists them.

| Maker | Best for | Say about it | Runs as |
| --- | --- | --- | --- |
| ElevenLabs | Any person, animal or character, and photographic or richly lit scenes | Generated picture. Costs ElevenLabs credits; you see the estimate first | A direct tool call in this session |
| Opus 5.6 | Inanimate objects, shapes and graphics only, in a flat, drawn look | Drawn as vector art. No ElevenLabs credits; uses model tokens | One helper set to Opus 5.6 |
| Your own photo | Something real you already have a picture of | Free, placed unchanged | A copied file |

## Ask

1. **Skip the question** when the request already names a maker, or this is a revision and the cover's `Cover art by:` line in `NOTES.md` names one. Say in one line which maker you are using. A named maker that does not suit the shot still gets step 3.
2. **Look at the agreed shot and recommend one.** Any living thing in it (a person, animal, face, hand or character, even small, stylised, in silhouette or in the background) recommends ElevenLabs. So does a photographic or richly lit look. Only inanimate objects, shapes or graphics in a flat, drawn look recommends Opus 5.6. When unsure, recommend ElevenLabs.
3. **Ask once, in one question:** "ElevenLabs or Opus 5.6?", the recommended maker first and marked as recommended, with its reason and what the table says about each, and the person's own photo as the third choice. Use the question tool when there is one. Then wait.
4. **Opus 5.6 picked for a living thing:** say that Opus 5.6 does not draw living things well, and offer ElevenLabs, a photo, or the same idea with no living thing in it. Wait for the answer. Draw a living thing only when the person asks for it again after hearing that; then the handoff's first line changes as [Opus 5.6](#opus-56) says.
5. **Save the answer** in the cover's `NOTES.md` as `Cover art by: ElevenLabs`, `Opus 5.6`, `own photo` or `built-in image tool`. A revision reuses it until the person asks to change it.

**Where the host has its own built-in image tool** as its default ([image tool defaults](../../setup/SKILL.md#image-tool-defaults)), use that tool and do not ask, unless the person names a maker. Save it as `Cover art by: built-in image tool`.

**Never swap by yourself.** When the chosen maker is missing, refused or fails, say so in one line, offer the others and wait.

**Never change the session.** Making a picture never switches the session's model or effort, and starts no new session. Switching the model makes the whole conversation be read again at full price.

## How each one runs

### ElevenLabs

A direct tool call from this session, following [image routing](../../visuals/references/image-routing.md) steps 2 to 4: show the estimate, wait for a yes, then generate one picture. Never start a helper for it. Save the picture in `images/` as a PNG or JPEG.

### Opus 5.6

Start exactly one helper (subagent) with its model set to Opus 5.6. Use this plugin's `cover-artist` helper when the session lists it: it has four tools, so it starts small. Otherwise use the helper type with the fewest tools that can still write a file, run a command and look at a picture. A general helper loads every tool in the session first, which can cost several times more than the drawing. Tell the person first, in one line, that it uses model tokens and no ElevenLabs credits. Build the shot with the engine's `art` command (section 3 of the cover skill), which already carries the art style, brand colours, title space and avoid list.

Send the helper only this, filled in. Never add the conversation, the story, or the text of a skill file:

```text
Draw one picture as SVG for a poster. Inanimate objects and graphics only: no people, animals or characters.
Picture: <the art command's output>
Canvas: viewBox "0 0 2160 2160", filled edge to edge. No text, no links to other files, no scripts.
Keep the whole subject inside x 1160 to 2040 and y 240 to 1200. Outside that box draw only plain background, with nothing that matters: every other part is cropped or sits under a title.
Save it as <absolute path>/images/cover-art-v<n>.svg
Turn it into a PNG, from <absolute engine folder>:
node <absolute path to this skill>/scripts/svg-to-png.mjs <the svg> <the same name>.png
Look at the PNG once. Fix the SVG at most once, only for something broken or unclear, and convert again.
Read no other files. Reply with the two file names, the model you run on, and one line on what the picture shows. Do not paste the SVG.
```

- **Limits:** one helper per cover, one drawing, one look, at most one fix. More rounds only when the person asks.
- **A living thing the person asked for again** after the warning in step 4: replace the first line with `Draw one picture as SVG for a poster. The person has heard that drawn living things look worse and asked for this one anyway.` Never use that line without their answer.
- **A later change** sends the same text with one more line, `Start from <the saved svg> and change only: <what>`, and a new version number.
- **Set `art.src`** to the PNG and `art.focus` to `[0.95, 0.12]`, which fits that box (focus places the crop between the edges, it is not a centre point), so every format keeps the whole subject and the title stays clear of it. The engine takes PNG or JPEG, never SVG; keep the SVG beside it for later changes.

**No helper on Opus 5.6 here:** when the host cannot start one, say which model would draw in this session instead and wait for an answer. With a yes, draw it here under the same limits.

### Your own photo

Copy it into `images/` beside `cover.json`, unchanged, as PNG or JPEG.

**A mix**, such as their photo as the subject over a drawn ground, only when the person asks for it: settle the maker of each layer by the same rules.
