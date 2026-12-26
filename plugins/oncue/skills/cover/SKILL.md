---
name: cover
description: Design a story's cover, a poster of the story built from art, a subject cut-out and a bold title in the project's own brand, rendered as PNGs for 9:16, 4:5, 1:1 and 16:9 and, when asked, as short silent loops. A cover stands on its own as a promo for the video or its topic, with or without a video, and the video can open on it. Use when the user asks for a cover, poster, thumbnail or promo graphic for a story, Short or video, such as "make a cover for this story", "design a poster for the Short", "make a YouTube thumbnail", "add motion to the cover", "start the video on the cover", "match the video to the cover" or "restyle the cover".
compatibility: 'Read and write access to the project folder. Node.js 22+, the bundled engine with Playwright Chromium to render, and ffmpeg for motion loops. Generated art needs an image-generation tool, drawn art a session that can start a helper on Opus 5.6; the person''s own photos need neither.'
argument-hint: '[path to the project folder or cover.json] [9:16|4:5|1:1|16:9] [motion]'
---

# Cover

A cover is a poster of the story: the story's key moment as a picture, its title set big over it, and the project's brand mark. It is designed once from layers and laid out for every format, so the same cover works as the Short's thumbnail, a feed post, a square promo and a YouTube thumbnail. It needs no video: a cover can promote a story, an event or a topic on its own.

Everything about a cover lives in `cover.json` ([field reference](references/cover-json.md)) beside `short.json`, or in its own folder for a cover with no video. The engine renders it to `cover/cover-<format>.png`, plus `cover/cover-<format>.mp4` loops with motion.

**Colours and type come from the project, never from OnCue.** With a `short.json` beside it, the cover wears that spec's brand (name, logo, ground, ink and accent colours, sans font). A standalone cover names its own `brand` in `cover.json`. Never invent brand colours: ask, or read them from the project as the storyboard skill does (`../storyboard/SKILL.md`).

**The video can open on it.** Without it, a video opens on the hook beat's built-in poster (the visuals skill's `scripts/cover.mjs`, `../visuals/SKILL.md`). When the person asks for the video to start on the story's cover, section 6 points the hook at `cover.json`, lays the cover's art faintly behind every beat, and section 7 can bring the video's colours to the cover. Either way, upload the 9:16 still as the Short's thumbnail and the 16:9 still as a YouTube video's.

## 1. Read the project

- Find the folder: the one holding `short.json`, the `cover.json` named, or a new folder for a standalone cover (the new-project skill, `../new-project/SKILL.md`, sets one up).
- Read `story.md` when it exists: its person, place and turn are what the cover shows. Read `shots.md` too: a placed picture may already be the cover's art, at no cost.
- Read `cover.json` when it exists. Then this is a revision (section 8), not a new cover.
- With no `short.json`, ask for the brand: name, logo (a square PNG), ground, ink and accent colours, and a font from the engine's installed set (`plus-jakarta-sans`, `inter`).

## 2. The brief

Ask the person to describe the cover in their own words: the moment it shows, the main image, what the title says, how it should feel. Their description comes first. Then ask only for what it leaves open, as one short set of choices:

| Chooser | Options |
| --- | --- |
| Style | `cinematic` (the story's moment full-bleed, a heavy title at the foot). Graphic novel, photo promo and documentary diagram are planned and not yet drawn by the engine: say so if asked, and offer cinematic |
| Main image | a person, an object, a place, or the person's own photo |
| Mood | energetic, calm, playful, tense, serious; sets the light and colour weight of the art |
| Formats | any of 9:16, 4:5, 1:1, 16:9 (all four by default). 16:9 is always kept, and 9:16 too for a Short: a full render adds them to any list, so every video has covers for both kinds of platform |
| Motion | still only, or a loop: the art pushes in or drifts and the subject floats |

Write the title, an optional kicker (series or number), tagline (one line, about 70 characters) and call to action from the brief and `story.md`. Mark one to three accent words in the title with `{braces}`. Show the words and the choices back in a few lines, and ask for changes before sourcing any art. Who makes the picture is asked later, in section 4, once the shot is agreed.

## 3. Plan the art

The art is one picture, the plate, plus an optional subject cut-out layered over it so the two can move apart.

- **What it shows**: the story's key moment, as a scene: who, where, doing what. Never a screen's contents, a real person, a logo or any text: words are set by the engine, never painted into the picture. The Truth rules (`../visuals/SKILL.md`, section 2) apply.
- **Leave room for the words.** The title sits on the lower third in 9:16, 4:5 and 1:1, and on the left half in 16:9. Ask for the subject and the brightest light in the upper middle and right, and calm ground below and to the left.
- **Square, large and centred.** One square plate at least 2160 px serves every format: each format crops it around `art.focus`. Set `focus` to where the subject is, such as `[0.5, 0.4]`.
- **One art style for the project.** Generated art follows the project's art style (`brand.art`; the storyboard skill's theme reference, `../storyboard/references/theme.md`, Art style, says how to ask for one). With none set, ask for one before generating and save it in the brand (`short.json`, or `cover.json`'s own `brand` for a standalone cover). Build the prompt with the engine from the shot's sentence: `node dist/cli.js art <folder>/cover.json --shot "<what it shows>"`. It adds the style, the brand colours (so the scrim and title sit in the picture), the cover's framing (subject up and right, calm space for the title) and the things to avoid. Never trim the avoid list: it is what keeps the art from looking cartoonish or carelessly generated.
- **The subject cut-out** is optional: a PNG with a transparent background of the main figure or object, only when the source can make one cleanly (or the person supplies one). Without it, the plate carries the subject and motion moves the plate alone.

## 4. Source the art

1. **Settle the shot first**: one sentence saying what the picture shows (section 3). The recommendation depends on it.
2. **Ask who makes the picture**: ElevenLabs, Opus 5.6 or the person's own photo, one question with a recommendation. Read [who makes the picture](references/art-makers.md) for when to skip it, what to recommend, and how each one runs. In short: any person, animal or character recommends ElevenLabs; only inanimate objects and graphics recommends Opus 5.6. Do not assume, and make no art before the answer.
3. **Make it the way that guide says.** ElevenLabs is a direct tool call after a yes to the estimate, never a helper. Opus 5.6 draws in one helper with a short handoff. Neither changes the session's model. [Drawn or generated](../visuals/references/image-routing.md#drawn-or-generated) applies to anything drawn.
4. **Edits to a picture** follow [image routing](../visuals/references/image-routing.md). Match the project art style in `brand.art`.
5. Use versioned names such as `images/cover-art-v2.png` and `images/cover-subject-v2.png`. Reference the chosen files in cover.json.

## 5. Write and render

Write `cover.json` ([field reference](references/cover-json.md)), then from the engine folder (set up as in the explainer-video skill, `../explainer-video/SKILL.md`):

```bash
node dist/cli.js cover <folder>/cover.json            # a PNG per format in <folder>/cover/
node dist/cli.js cover <folder>/cover.json --motion   # also a silent loop MP4 per format
node dist/cli.js cover <folder>/cover.json --formats 9:16,16:9
```

A full render always includes 16:9, and 9:16 when the video beside the cover is vertical, whatever `formats` lists: each is a crop of the same art plate, so the extra size costs nothing. `--formats` re-renders only the sizes named, for a fix to one of them.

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
- Carry the cover through the video: offer `theme.wash` in `short.json`, which lays the cover's art into the ground behind every beat after the hook. Suggest `faint` (7%) and mention `light` (12%); set it when the person agrees, and leave it off when they decline. Cards, panels and picture beats stand over it, so it shows in the space around them. It needs the hook's `storyCover`, and it appears in the video, the stills and the deck. Never add the cover to the beats after the render with ffmpeg: a re-render loses it, and it tints the cards.

Run `check`, then `stills --at 0` and one still in a content beat, from the engine folder, and look at both frames, as in section 5: the cover opens the video, and the wash reads as a texture behind the cards, never as a second picture competing with them. The deck's hook slide carries the cover too, and with a wash every slide's background carries it. Safe after the voiceover: no narration changes.

Then offer section 7, once, in one line: the video's colours can be brought to the cover's.

## 7. Match the video to the cover

Only after the cover is approved and the video opens on it, and only when the person agrees. The cover's art sets the mood; this brings the beats' colours to it, so every beat reads as part of the same story. Nothing is redrawn: every beat takes its colours from `brand.colors`, so changing them restyles them all.

1. **Look at the cover.** Open `cover/cover-9x16.png` and the art. Name its two or three strongest colours and where they are. Colours picked from a picture are approximate: say so.
2. **Propose, don't apply.** Suggest new values for `accent` and `highlight` from the art's strongest colours, and for `panel` and `chip` as light tints of the new accent on the ground. Keep `ground`, `ink`, `muted` and `card` unless the person asks: they carry the contrast of every line of text. Show the proposal as a before and after table of `brand.colors`, one row per colour that changes, with a few words on where in the art each new one comes from.
3. **Check it before showing it.** Write the proposal to a copy beside the spec (`short.match.json`) and run `check` on it. Fix any contrast failure by darkening or lightening that colour toward its old value, never by changing `ground` or `ink`, and say what moved. Delete the copy afterwards.
4. **Apply on a yes.** Write the approved colours into `short.json`, run `check` and `stills`, and show two or three content beats. Note the old colours in the project notes, so the change can be undone in one step.
5. **Ask whose brand it is.** When the project shares its brand across videos (a `DESIGN.md`, or other videos in the project with the same `brand`), ask whether the new colours are for this video only or for the project; change only this `short.json` unless told otherwise.

The cover and the beats share `brand.art`, so pictures generated later already match the cover's style; nothing to do there.

## 8. Change it on request

Edit `cover.json` and render again. Only what the person names changes.

| Request | Change |
| --- | --- |
| "a different title", "shorter tagline" | `title`, `tagline` |
| "keep the runner in frame on the square" | move `art.focus` toward the subject |
| "only the thumbnail" | `--formats 16:9`, or `formats` in `cover.json` |
| "add motion", "slower", "more movement" | `--motion`; `motion.seconds` (2 to 20), `motion.amount` (`subtle`, `medium`, `strong`) |
| "pan instead of zoom", "hold the picture still" | `motion.move`: `drift` or `still` |
| "a different picture" | back to section 3 for the art, with the same maker; the words and brand stay |
| "draw it instead", "use ElevenLabs instead" | section 4 with the maker they named; save the new `Cover art by:` line |
| "restyle the cover" | `style`; the layers stay, so no new art is needed. Only `cinematic` is drawn today |
| "put the cover behind every beat", "more" or "less of the cover in the background", "take it out" | `theme.wash` in `short.json`: `faint`, `light` or `none` |
| "match the video to the cover", "use the cover's colours" | section 7 |

## 9. Deliver

Send the stills, and the loops when made. Say which file goes where: `cover-9x16.png` as the Short's thumbnail, `cover-16x9.png` as a YouTube thumbnail, `cover-4x5.png` for a feed post, `cover-1x1.png` for a square promo, and the MP4 loops for animated posts. Report the credits spent against the budget when art was generated. Note who made the art (the `Cover art by:` line) and any credit line in the project notes, as the record skill reads them (`../record/SKILL.md`).

## What this skill does not do

- Change the narration, or touch `short.json` beyond the hook's `storyCover` and `headline`, `theme.wash`, and the brand colours the person approved in section 7.
- Paint words into the art, or use a real person's likeness or another brand's logo.
- Pick brand colours the project has not given, or change them without a yes: section 7 proposes, the person decides.
