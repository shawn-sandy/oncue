---
name: cover
description: Design a story's cover, a poster of the story built from art, a subject cut-out and a bold title in the project's own brand, rendered as PNGs for 9:16, 4:5, 1:1 and 16:9 and, when asked, as short silent loops. A cover stands on its own as a promo for the video or its topic, with or without a video, and the video can open on it. Use when the user asks for a cover, poster, thumbnail or promo graphic for a story, Short or video, such as "make a cover for this story", "design a poster for the Short", "make a YouTube thumbnail", "add motion to the cover", "start the video on the cover" or "restyle the cover".
compatibility: 'Read and write access to the project folder. Node.js 22+, the bundled engine with Playwright Chromium to render, and ffmpeg for motion loops. Generated art needs an image-generation tool such as the ElevenLabs creative tools; the person''s own photos need none.'
argument-hint: '[path to the project folder or cover.json] [9:16|4:5|1:1|16:9] [motion]'
---

# Cover

A cover is a poster of the story: the story's key moment as a picture, its title set big over it, and the project's brand mark. It is designed once from layers and laid out for every format, so the same cover works as the Short's thumbnail, a feed post, a square promo and a YouTube thumbnail. It needs no video: a cover can promote a story, an event or a topic on its own.

Everything about a cover lives in `cover.json` ([field reference](references/cover-json.md)) beside `short.json`, or in its own folder for a cover with no video. The engine renders it to `cover/cover-<format>.png`, plus `cover/cover-<format>.mp4` loops with motion.

**Colours and type come from the project, never from OnCue.** With a `short.json` beside it, the cover wears that spec's brand (name, logo, ground, ink and accent colours, sans font). A standalone cover names its own `brand` in `cover.json`. Never invent brand colours: ask, or read them from the project as the storyboard skill does (`../storyboard/SKILL.md`).

**The video can open on it.** Without it, a video opens on the hook beat's built-in poster (the visuals skill's `scripts/cover.mjs`, `../visuals/SKILL.md`). When the person asks for the video to start on the story's cover, section 6 points the hook at `cover.json`. Either way, upload the 9:16 still as the Short's thumbnail and the 16:9 still as a YouTube video's.

## 1. Read the project

- Find the folder: the one holding `short.json`, the `cover.json` named, or a new folder for a standalone cover (the new-project skill, `../new-project/SKILL.md`, sets one up).
- Read `story.md` when it exists: its person, place and turn are what the cover shows. Read `shots.md` too: a placed picture may already be the cover's art, at no cost.
- Read `cover.json` when it exists. Then this is a revision (section 6), not a new cover.
- With no `short.json`, ask for the brand: name, logo (a square PNG), ground, ink and accent colours, and a font from the engine's installed set (`plus-jakarta-sans`, `inter`).

## 2. The brief

Ask the person to describe the cover in their own words: the moment it shows, the main image, what the title says, how it should feel. Their description comes first. Then ask only for what it leaves open, as one short set of choices:

| Chooser | Options |
| --- | --- |
| Style | `cinematic` (the story's moment full-bleed, a heavy title at the foot). Graphic novel, photo promo and documentary diagram are planned and not yet drawn by the engine: say so if asked, and offer cinematic |
| Main image | a person, an object, a place, or the person's own photo |
| Mood | energetic, calm, playful, tense, serious; sets the light and colour weight of the art |
| Art source | generated art, the person's photos, or a mix |
| Formats | any of 9:16, 4:5, 1:1, 16:9 (all four by default) |
| Motion | still only, or a loop: the art pushes in or drifts and the subject floats |

Write the title, an optional kicker (series or number), tagline (one line, about 70 characters) and call to action from the brief and `story.md`. Mark one to three accent words in the title with `{braces}`. Show the words and the choices back in a few lines, and ask for changes before sourcing any art.

## 3. Plan the art

The art is one picture, the plate, plus an optional subject cut-out layered over it so the two can move apart.

- **What it shows**: the story's key moment, as a scene: who, where, doing what. Never a screen's contents, a real person, a logo or any text: words are set by the engine, never painted into the picture. The Truth rules (`../visuals/SKILL.md`, section 2) apply.
- **Leave room for the words.** The title sits on the lower third in 9:16, 4:5 and 1:1, and on the left half in 16:9. Ask for the subject and the brightest light in the upper middle and right, and calm ground below and to the left.
- **Square, large and centred.** One square plate at least 2160 px serves every format: each format crops it around `art.focus`. Set `focus` to where the subject is, such as `[0.5, 0.4]`.
- **One art style for the project.** Generated art follows the project's art style (`brand.art`; the storyboard skill's theme reference, `../storyboard/references/theme.md`, Art style, says how to ask for one). With none set, ask for one before generating and save it in the brand (`short.json`, or `cover.json`'s own `brand` for a standalone cover). Build the prompt with the engine from the shot's sentence: `node dist/cli.js art <folder>/cover.json --shot "<what it shows>"`. It adds the style, the brand colours (so the scrim and title sit in the picture), the cover's framing (subject up and right, calm space for the title) and the things to avoid. Never trim the avoid list: it is what keeps the art from looking cartoonish or carelessly generated.
- **The subject cut-out** is optional: a PNG with a transparent background of the main figure or object, only when the source can make one cleanly (or the person supplies one). Without it, the plate carries the subject and motion moves the plate alone.

## 4. Source the art

1. **Ask where the art comes from, every time**: generated art, the person's photos, or a mix. Do not assume.
2. **Photos**: copy them into `images/` beside `cover.json` as PNG or JPEG.
3. **Generated art only: budget first.** Ask for a credit budget, estimate each call (`creative_generate_image` with `estimate_only` on the ElevenLabs connector) and stop before any call that would pass it, retries included. Generate on one flow, show the results, let the person choose, and download the chosen `full_res_url` (Node `fetch`; inside a sandbox set `NODE_USE_ENV_PROXY=1`) into `images/`. The cover and an illustrated video's pictures share `brand.art`, so they match.
4. Name the files `images/cover-art.<ext>` and `images/cover-subject.png`.

## 5. Write and render

Write `cover.json` ([field reference](references/cover-json.md)), then from the engine folder (set up as in the explainer-video skill, `../explainer-video/SKILL.md`):

```bash
node dist/cli.js cover <folder>/cover.json            # a PNG per format in <folder>/cover/
node dist/cli.js cover <folder>/cover.json --motion   # also a silent loop MP4 per format
node dist/cli.js cover <folder>/cover.json --formats 9:16,16:9
```

Errors name the field to fix (`cover.json art.src: file not found`). Read every warning:

- **ink on ground** or **accent on ground** under contrast: the title would not read on the scrim. Say so and ask for a darker ground or lighter ink; never change the project's brand on your own.
- **the title was shrunk to fit**: shorten the title or tagline rather than accept small type.
- **art is too small** or **subject has no transparency**: source it again.

Open each PNG and look at it before showing it: the subject clear of the title, nothing important cut off by a crop (move `focus`), the title readable. The loop starts and ends on the still, so the first frame of each MP4 is its PNG.

## 6. Open the video on the cover

Only when the person asks ("start the video on the cover", "use the cover as the first frame"). In `short.json`, on the hook beat, remove `cover` and set `"storyCover": "cover.json"` (the path from `short.json`). Change no `vo`. Then:

- Set the hook's `headline` to the cover's `title`, so the thumbnail and the opening match; keep its `headlineCue`. Ask first when the headline differs, since it is the video's opening line on screen.
- The cover's art fills the hook with its motion as the camera (`in` pushes in, `drift` pans, `still` holds), starting from rest on the first frame. The subject stands still over it in the video.
- In the video the cover always wears the video's brand, so one video never mixes two; a `brand` in `cover.json` applies to its standalone stills only. `check` warns about its contrast and pictures under the hook's beat.

Run `check` and `stills --at 0` from the engine folder and look at the frame, as in section 5. The deck's hook slide carries the cover too. Safe after the voiceover: no narration changes.

## 7. Change it on request

Edit `cover.json` and render again. Only what the person names changes.

| Request | Change |
| --- | --- |
| "a different title", "shorter tagline" | `title`, `tagline` |
| "keep the runner in frame on the square" | move `art.focus` toward the subject |
| "only the thumbnail" | `--formats 16:9`, or `formats` in `cover.json` |
| "add motion", "slower", "more movement" | `--motion`; `motion.seconds` (2 to 20), `motion.amount` (`subtle`, `medium`, `strong`) |
| "pan instead of zoom", "hold the picture still" | `motion.move`: `drift` or `still` |
| "a different picture" | back to section 3 for the art; the words and brand stay |
| "restyle the cover" | `style`; the layers stay, so no new art is needed. Only `cinematic` is drawn today |

## 8. Deliver

Send the stills, and the loops when made. Say which file goes where: `cover-9x16.png` as the Short's thumbnail, `cover-16x9.png` as a YouTube thumbnail, `cover-4x5.png` for a feed post, `cover-1x1.png` for a square promo, and the MP4 loops for animated posts. Report the credits spent against the budget when art was generated. Note the cover's art source and any credit line in the project notes, as the record skill reads them (`../record/SKILL.md`).

## What this skill does not do

- Change the narration, or touch `short.json` beyond the hook's `storyCover` and `headline` when the person asks to open the video on the cover.
- Paint words into the art, or use a real person's likeness or another brand's logo.
- Pick brand colours the project has not given.
