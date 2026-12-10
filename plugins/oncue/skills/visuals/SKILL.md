---
name: visuals
description: Put real pictures in an OnCue explainer, a vertical Short or a 16:9 YouTube video. Place the person's screenshots and photos, draw diagrams, charts and timelines as PNG, use an image-generation tool when the session has one, or find openly licensed images with credits, each written into short.json as an image beat with alt text and a cue word, or, for an illustrated video, full-frame picture beats the camera moves across. Use when the user wants to add images, pictures, photos or screenshots to a Short, make the pictures for an illustrated short, recommend or create visuals for beats, make a diagram, or swap icons. Pictures change only the scene, so they are safe after the voiceover is recorded.
compatibility: 'Supplied or licensed images and writable project files. Node.js 22+ and the bundled engine for image validation; Playwright Chromium for diagram PNGs and preview stills. Image generation is optional; ffprobe for voice-timed stills.'
argument-hint: '[path to short.json] [beat numbers]'
---

# Visuals

Fill beats with pictures that are true: the person's own screens, diagrams drawn from real facts, or images whose license is known. Each one becomes an `image` beat in `short.json` (spec reference, `../storyboard/references/spec.md`, Scene kinds).

Without writable files, return the proposed beat changes and picture sources in the reply. Without the engine or browser, keep diagram sources and draft placement available, and report validation or PNG/still rendering as not run. Never claim an unrendered placement is verified.

## 1. Read the project

- Pictures change only a beat's `scene`, never its `vo`, so they are safe at every stage, after the voiceover and after a render too: nothing is recorded again. Change no `vo` here; narration belongs to the research skill (`../research/SKILL.md`).
- An `imageCue` must be a word already in that beat's `vo` (matched as a prefix, ignoring case and punctuation). Pick the word that names what the picture shows.
- Read the Visual ideas and Credits in `research.md` beside `short.json` when it exists.
- Swapping icons is here too: `icon` fields take Feather names from `react-icons/fi`, such as `FiLayers`, `FiSearch` or `FiClock`.

## 2. Truth rules

Never generate or draw:

- **A product's interface**, the person's or anyone else's: an app screen, a web page, a dashboard, a saved item inside another tool.
- **A real person.**
- **A logo or brand mark**, beyond the `brand.logo` the person supplied.
- **A chart of real data from an image model.** Draw it from the real, sourced numbers instead, with the source in the caption or under Credits.

When a request needs one of these and no real picture was supplied, make nothing yet. Ask for a real screenshot or photo to place as an `image` beat, or offer a diagram labelled as illustrative, and wait for the person to choose.

## 3. Source the picture

Use the first source that fits:

1. **The person's own screenshots and photos.** Ask for one whenever the beat shows a real screen, page, product, person or place. Copy it into `images/` beside `short.json`.
2. **A drawn diagram, chart or timeline.** Write it as SVG, or HTML with `body { margin: 0 }`, sized to the viewport, in the brand colours from `brand.colors`, with short labels only. Turn it into a PNG with Playwright from the engine folder (set up as in the explainer-video skill, `../explainer-video/SKILL.md`), using absolute paths:

   ```bash
   node - "/absolute/path/to/diagram.svg" "/absolute/path/to/images/beat-03.png" 1080 1080 <<'NODE'
   const { chromium } = require("playwright");
   const { launchOptions } = require("./dist/capture.js");
   const { pathToFileURL } = require("node:url");
   const { mkdirSync } = require("node:fs");
   const { dirname } = require("node:path");
   const [input, output, width, height] = process.argv.slice(2);
   (async () => {
     const browser = await chromium.launch(launchOptions());
     try {
       const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
       await page.goto(pathToFileURL(input).href);
       await page.evaluate(() => document.fonts.ready);
       mkdirSync(dirname(output), { recursive: true });
       await page.screenshot({ path: output });
     } finally { await browser.close(); }
   })().catch(error => { console.error(error); process.exitCode = 1; });
   NODE
   ```

   This uses the same `ONCUE_CHROMIUM_PATH` selection as stills. If the engine or browser is unavailable, keep the diagram source and report PNG generation as unverified; do not claim it rendered. Use 1080×1080 for a portrait Short and 1920×1080 for a landscape video, so the diagram fills most of its frame. When it stands in for something real, say so in the caption, such as "Diagram" or "Illustration".
3. **An image-generation tool, only when the session has one.** Name the tool, say it may spend credits, and ask before generating. Use it for generic, illustrative scenes only, never for anything under Truth rules.
4. **An openly licensed image** (public domain, CC0, CC BY, CC BY-SA, or a site licence such as Unsplash's or Pexels'). Record its title, author, licence and link under Credits in `research.md`, and put an attribution in the caption when the licence asks for one. A picture whose licence you could not confirm may still be placed, but flag it under Credits and in your delivery note as needing a check before publishing.

## Two lanes: diagram and art

A picture can be an `image` beat (sections 3 to 5), or one of two lanes that write an `html` beat. An `html` beat animates on cue words and fills the frame edge to edge, which an `image` beat cannot. Both lanes change only a beat's `scene`, never its `vo`, and the Truth rules above still apply to both.

Pick a lane per beat:

- **Diagram** for a `grid`, `list` or `steps` beat that explains something. One script draws a diagram from the beat's own items: a source, and one branch per item that strokes itself on that item's existing cue word. Free and offline. The last item is highlighted.
- **Art** for a `hook` or `cta` beat that sets a mood. A picture fills the whole frame behind the beat's own headline and text, which keep their cue words.
- Everything else (`card`, `chat`, `media`, `image`, `html`) gets neither lane; its fixed layout already shows its structure.

The scripts are bundled in `scripts/` in this skill's folder. Run them from the engine folder, the writable `oncue-engine/` copy set up as in the explainer-video skill: they read that folder's `dist/` and `sharp`, and stop with a message when run anywhere else.

```bash
node <skill folder>/scripts/diagram.mjs <folder>/short.json <beat>            # prints the scene; add --write to apply it
node <skill folder>/scripts/diagram.mjs <folder>/short.json <beat> --layout flow
node <skill folder>/scripts/art-beat.mjs <folder>/short.json <beat> <image> --write
```

`art-beat.mjs` places a picture you already have; it generates nothing. It re-encodes to a JPEG of at most 1600 px and refuses, with the measured size, a picture that stays over 150 KB, because html beats take pictures only as `data:` URIs inside `short.json`. To make the picture with the ElevenLabs connector, in this order:

1. Call `creative_generate_image` with `estimate_only` and tell the person the credits it would spend. Ask before generating.
2. Build one style prompt for every art beat from `brand.colors`, and forbid text, logos and interfaces (Truth rules). Generate one flow so the pictures match.
3. Read the results with `creative_get_generations`, let the person choose, and download the chosen `full_res_url` with Node `fetch` (inside a sandbox set `NODE_USE_ENV_PROXY=1`).
4. Run `art-beat.mjs` on the downloaded file. Smooth, painterly art compresses well; fine grain does not.

Then `check`, and run `stills --at <time>` at each cue time of a diagram beat to see its branches arrive, and at the end of an art beat to see the headline on the picture. Under `theme.transition` `3d` the diagram's rows tip in like built-in cards. An art beat covers any `theme.backdrop` on its own beat, on purpose: the picture is the mood there. In the deck, an `html` beat shows only its `points`, so both lanes write the beat's own text there.

## Illustrated beats

In illustrated mode (storyboard skill, Illustrated mode; only when the person asked for an illustrated video), each shot in `shots.md` becomes a `picture` beat: one picture fills the frame and the camera moves across it (spec reference, Scene kinds). The Truth rules above still apply: the people and places in a story may be invented and drawn, but never a product's interface, a real person or a logo. A real screen in a shot is shown as the person's own screenshot, as an `image` beat or a photo they supply.

1. **Ask where the pictures come from, every time.** Generated art, the person's own photos, or a mix (photos for real places and products, art for the invented people and moments). Do not assume. Record each shot's source in `shots.md`.
2. **Match each shot to its beat before placing anything.** `shots.md` keys shots by beat number and quotes each beat's opening words. Beats can move after the list is written, so before placing a picture, check that the shot's quoted words still open that beat's `vo`. When they do not, stop and ask which beat the shot belongs to.
3. **Photo shots: copy them in.** Copy each photo the person supplies into `images/` beside `short.json` as PNG or JPEG. No connector, budget or generation is involved.
4. **Generated shots only: budget, one look, one flow.**
    - Ask for a credit budget for this video and record it in `shots.md`. Before each generation, estimate its cost (`creative_generate_image` with `estimate_only` on the ElevenLabs connector) and keep a running total there. Stop and ask before any call that would pass the budget, retries included; never pass it on your own.
    - Write one style prompt for the whole video from the person's words and `brand.colors`, the same framing for the frame's shape (9:16 or 16:9), and keep it for every generated shot. Forbid text, logos and interfaces in it. When one person appears in several shots, describe them the same way in each prompt, and say that faces and clothes can still drift between pictures so the person should look at them side by side.
    - Generate every shot on one flow so the pictures match. Read the results with `creative_get_generations`, let the person choose, and download the chosen `full_res_url` (Node `fetch`; inside a sandbox set `NODE_USE_ENV_PROXY=1`) into `images/`.
5. **Place.** Set each beat to `picture` with `src`, `alt` (what the picture shows), the shot's `camera`, and its `title` and `caption` if any. Pictures at least 1920 px on the long side keep the camera's zoom sharp.

Then `check`. To see each camera move, `stills --at` a time just after each picture beat starts (about 0.05 s in, once it is visible) and one at its end. `stills --at` removes the review page, so finish with a plain `stills` run to rebuild it, and republish it if it was published. Report the credits spent against the budget.

An illustrated video is not finished while any shot in `shots.md` is still a placeholder beat: the deck and the video wait for every picture.

## The cover, from the video's prompt

The first frame is the video's cover: the hook beat's poster. Without `cover` every video opens on the same poster, so give every new video its own, picked from the prompt the person used to ask for the video (the brief's topic, audience and angle, in their words). Free, offline, no credits:

```bash
node <skill folder>/scripts/cover.mjs <folder>/short.json --prompt "<the video's prompt>" --write --out <folder>/cover.png
```

Each `style` is its own composition, drawn by the engine in one clean vocabulary (flat colour, the logo on a disc or tile, hairline and dashed figures, a dot, line or grid texture):

| `style` | Composition | Picked by prompts about |
| --- | --- | --- |
| `poster` | Logo and rings upper right, headline lower left, hatched band at the foot | habits, memory, repetition |
| `blueprint` | Monospace headline on top over a hatched rule, small logo tile at the foot, grid texture | code, CLIs, tools, data |
| `burst` | Everything centred: logo in rays, centred headline below | launches, newcomers, simple ideas |
| `split` | Colour block on top with stacked tiles, ink headline on the ground below | how something works inside |
| `orbit` | Oversized headline at the foot, orbits bleeding off a top corner | teams, sharing, connecting |

A hash of the prompt picks the `fill` (`accent` or `ink`) and `flip`, so two prompts get two covers and the same prompt always gets the same one. `--write` sets `cover` on the hook in `short.json`, which the video then draws with its motion; `--out` renders the cover frame as a PNG for a thumbnail upload, without touching `build/`. Tell the person the style, fill and side it chose. To change one, set that key in `cover` by hand (spec reference, `../storyboard/references/spec.md`). Square frames keep the poster's compact layout and differ only by figure and fill. Never swap in generated art for the cover.

## 4. Picture rules

- PNG or JPEG only (`.png`, `.jpg`, `.jpeg`). `check` rejects SVG, WebP and GIF, so convert first; it reads the file itself, so renaming `.webp` to `.png` fails too.
- At least 1080 px on the long side. Bigger is fine: the video uses a copy at most 2160 px on the long side, and the deck a full-size copy. Neither keeps the picture's metadata, such as where a phone photo was taken.
- No text inside generated pictures, which models misspell. Words go in the title and caption; a drawn diagram may carry short labels.
- Put the brand colours in the generation prompt or the SVG.
- `alt` says what the picture shows, in one sentence: "Diagram: a web page becomes a clip with a summary, tags and its source link."
- A `caption` is optional: one line of about 40 characters.

## 5. Write the beat

Name each file `images/beat-<NN>.<ext>` by its beat number, and switch that beat's scene to `image`, keeping its `kicker` and `title` when they still fit and leaving its `vo` exactly as it is:

```json
{
  "kind": "image",
  "kicker": "How it works",
  "title": "Every page becomes a {clip}",
  "src": "images/beat-03.png",
  "alt": "Diagram: a web page becomes a clip with a summary, tags and its source link",
  "imageCue": { "word": "saves" },
  "caption": "Diagram",
  "captionCue": { "word": "tags" }
}
```

Then, from the engine folder:

```bash
node dist/cli.js check <folder>/short.json
node dist/cli.js stills <folder>/short.json --words <folder>/words.json --audio <folder>/voiceover.mp3
```

Pass the take being timed: `words.json` and `voiceover.mp3`, or a matching pair such as `words-take1.json` and `voiceover-take1.mp3` while the person is still choosing. Leave out `--words` and `--audio` when there is no pair. Fix every cue warning by choosing an `imageCue` or `captionCue` word that is in that beat's `vo`, and look at the beat's still: the picture is in its frame, uncropped, with nothing in the bottom ~350 px of a portrait frame. Only then report the visual as verified. If required rendering tools are unavailable, save the draft placement and report which checks were not run.

## 6. Deliver

Say which beats changed and where each picture came from, list any licence flagged for a check before publishing, and offer the next step: rebuild the deck (`../vertical-deck/SKILL.md`) or render the video again (`../animate-short/SKILL.md`). Pictures need no new recording.
