# short.json reference

One file describes one explainer. The deck, the voiceover script, the animated video and the storyboard canvas all read it, so an edit here flows everywhere.

The full worked example is the engine's `examples/sample/short.json`.

## Top level

| Field | Type | Notes |
| --- | --- | --- |
| `title` | string | Name of the explainer; becomes the deck title. |
| `format` | `{ width, height }` | Pixels. `1080` × `1920` (9:16) for YouTube Shorts, Reels and TikTok; `1920` × `1080` (16:9) for a YouTube video or a landscape deck. Wider than tall uses the landscape layout, anything else the portrait one, so square and 4:5 sizes (`1080` × `1080`, `1080` × `1350`) keep its Shorts inset, leaving less room, so dense scenes shrink; the deck snaps to 9:16 or 16:9 the same way. Each side must be an even whole number from 320 to 4096 (H.264 needs even sizes), and the long side at most 2.4× the short side. A scene too big for its frame is shrunk to fit, with a warning, and every scene's scale is written to `build/fit.json`. |
| `brand` | object | Colours, logo and fonts. See below. |
| `theme` | object | Optional. Corners, type size, spacing, background, header and backdrop. See below. |
| `voice` | object | Optional. `use` is the saved voice choice: `kokoro` (free, runs on this computer), `elevenlabs` (paid) or `recording` (the person's own). Unset means nobody has chosen, so the voiceover skill asks. `say` holds spellings only the free voice reads, by the written word, such as `{ "Nguyen": "win" }`; they are never drawn. Neither key changes a frame or a slide. |
| `lines` | array | One entry per beat, in order. Each beat is one voiceover line and one scene. |

## brand

| Field | Notes |
| --- | --- |
| `name` | Shown in the header of content scenes and as the reply label in chat scenes (lower-cased). |
| `logo` | Square PNG, path relative to `short.json`. |
| `colors` | Thirteen `#rrggbb` values, listed below. |
| `fonts.sans`, `fonts.mono` | `@fontsource` package names for the video, such as `plus-jakarta-sans`, `inter`, `jetbrains-mono`. Install any you add with `npm install @fontsource/<name>` in the engine folder. |
| `deckFonts.head`, `deckFonts.body` | Font names written into the .pptx. PowerPoint renders them, so prefer ones that ship with Office: Arial, Calibri, Cambria. |
| `deckFonts.mono` | Optional. The deck's font for kickers, inline code, tags and timestamps. Default `Courier New`, whatever `fonts.mono` says. |
| `art` | Optional. The project's art style for generated pictures: `style` (`editorial-photo`, `flat-vector`, `clean-3d`, `line-art` or `print`), `notes` (the person's own direction, up to 400 characters) and `avoid` (a list of short phrases). Nothing is drawn from it: the `art` command builds every generated picture's prompt from it. See [Art style](theme.md#art-style). |

Colours. There is no light or dark switch: text is drawn in `ink` and `muted` on `ground` and `card`, so a dark ground with light ink and a light ground with dark ink both work. On a light ground, set `theme.background` to `flat`, or to `subtle` with a light `panel`: the glows in the `panel` and `highlight` colours read as smudges on a light ground.

| Key | Used for |
| --- | --- |
| `ground` | Background, and the text and icons on `highlight` and `accent` fills: step numbers, the play button, the call-to-action pill, and in the deck the icon dots and "you" chat bubbles. |
| `card`, `chip`, `rule` | Card fill, small fills such as icon circles and timestamps, hairlines. |
| `ink`, `muted` | Main text, secondary text. Keep `muted` at 4.5:1 or better on `ground` and `card`; `check` warns when it is not. |
| `accent` | `{accent}` words in titles, kickers, icons, the reply label. |
| `highlight` | Strings, step numbers, the progress bar and the spotlight glow. |
| `you` | The "you" speaker label in chat scenes. |
| `panel`, `panelInk`, `panelMuted`, `panelRule` | The saved-result card in `card` scenes and the `steps` result bar. |

`check` computes the WCAG contrast ratio of every text-and-fill pair the renderers draw and warns below 4.5:1, naming both keys:

```text
warning: brand.colors.muted on brand.colors.card is 1.00:1; text needs 4.5:1 or more.
```

The pairs: `ink`, `muted` and `accent` on `ground` and on `card`; `highlight` on `ground`; `accent` on `chip`; `you` on `card`; `panelInk`, `panelMuted`, `accent` and `ink` on `panel`; `panelInk` on `panelRule`; `ground` on `highlight` and on `accent`. It is a warning, not an error; fix each one before showing stills.

Take these from the person's design system when they have one; [the theme guide](theme.md) maps each kind of input to these keys.

## theme

Optional. Each key picks a named scale, and the same scale drives the video and the deck. Every key is optional: an unset key takes its default, so a spec without `theme` renders the default look: soft corners, a flat ground, hairline borders and semibold headings.

```json
"theme": { "radius": "soft", "density": "compact", "background": "flat", "header": "logo" }
```

| Key | Values | Changes |
| --- | --- | --- |
| `radius` | `sharp`, `soft` (default), `round` | Corners of cards, the result panel, chat bubbles, tiles, the media player and the `steps` result bar, at ×0.2, ×0.55 and ×1. Pills and circles stay round. Deck card corners scale the same way. |
| `type` | `small`, `regular` (default), `large` | Every font size in the video and every point size in the deck, at ×0.9, ×1 and ×1.1. |
| `density` | `compact`, `regular` (default), `airy` | Gaps and paddings between and inside items in the video, and the gaps between items in the deck, at ×0.75, ×1 and ×1.3. The frame margins and the Shorts safe area do not move. |
| `background` | `glow`, `subtle`, `flat` (default) | `glow`: three slow-drifting blurred lights in the `panel`, `chip` and `highlight` colours. `subtle`: the same lights at 40% strength. `flat`: the `ground` colour alone. Video only; the deck is always a flat ground. |
| `wash` | `none` (default), `faint`, `light` | The story cover's art laid into the `ground` behind every beat, at 7% (`faint`) or 12% (`light`) over the ground colour, cropped around the cover's `art.focus`. Cards, panels and full-frame beats (the hook's cover, `picture` beats) stand over it, so it shows in the space around them and through anything see-through. It ties every beat to the cover the video opens on. Needs a `hook` with `storyCover`: `check` refuses it otherwise. In the video, the stills and the deck, where it is each slide's background. |
| `header` | `brand` (default), `logo`, `none` | The brand row on every content scene, in the video and the deck: logo and name, logo only, or nothing. `hook` and `cta` scenes have no header either way. |
| `stroke` | `bold`, `hairline` (default) | Card borders. `bold`: 2px borders on cards, chat bubbles, tiles, the media player and the image card, and a 3px rule in the result panel. `hairline`: 1px borders and a 2px panel rule. In the deck, `hairline` outlines the same five shapes (list items, chat turns, tiles, the player and the image card) with a 0.75pt line in the `rule` colour; `bold` leaves deck shapes unoutlined. |
| `backdrop` | `none` (default), `space`, `calm`, `drift` | `space`: a Three.js layer behind the cards. Each scene has its own place in a 3D field of points; the camera travels there as the scene starts, every cue word swells and brightens the points, and the cards tilt slightly with the camera. It adds no 3D objects of its own, so the cards stay the subject. Coloured from `accent`, `highlight` and `ground`. Video only, and rendering takes longer because every frame draws WebGL. Needs WebGL in the rendering Chromium (software WebGL works). `calm`: the same layer toned down for long landscape videos, with a fifth of the particles and half the camera sway and card tilt. `drift`: the quietest, a sparse field of soft points turning slowly in depth behind fixed cards, with no camera travel, no pulse on cue words and no card tilt. |
| `transition` | `fade` (default), `blur`, `3d` | How one scene hands over to the next. `fade`: the outgoing scene lifts away as the next fades in. `blur`: the outgoing scene grows and blurs as if pushed through the lens, and the next one starts small and soft and pulls into focus. With a `backdrop`, its points defocus in step during the camera move. `3d`: the incoming scene swings in on a hinge from the side, set back in depth, as the outgoing one swings away; inside it, every element that enters with `up`, `left`, `right` or `pop` tips in from a 3D angle and settles flat. Video only. |
| `htmlStyle` | `basic` (default), `organic`, `indie`, `neon`, `corporate`, or a `.css` file path | The style kit for `html` beats: how the shared `st-*` classes look. `basic` follows `brand.colors`; the others carry their own palette. A path ending in `.css` is your own kit, relative to `short.json`. Video only. See [Style kits](#style-kits). |
| `weight` | `heavy`, `semibold` (default) | Heading weight: the titles, hook and cta headlines, the result panel title and the step numbers, at 800 or 600. Other bold text keeps its weight. Video only: PowerPoint bold is on or off, so the deck ignores `weight`. |

`check` rejects an unknown key or value, naming the field and the allowed values: `short.json theme.radius: must be one of sharp, soft, round`, or `short.json theme.shape: is not a theme key; use radius, type, density, background, stroke, weight, wash, header, backdrop, transition, htmlStyle`.

A theme changes no `vo`, so restyling after the voiceover is recorded is safe: render the stills, deck and video again; nothing is re-recorded. [The theme guide](theme.md) turns words, a DESIGN.md, design tokens, Figma, an image or a site into these values.

## lines[]

| Field | Notes |
| --- | --- |
| `vo` | Exactly what the narrator says. Start every line with a new sentence. Lines are found in the transcript by their first word at a sentence start, so the first word must survive transcription (avoid starting a line with a number or symbol). |
| `motion` | Optional production note for the storyboard. Not rendered. |
| `scene` | What appears, by `kind`. |

`check` warns, naming both beats, when the split would start a beat inside an earlier beat, usually because its first word also starts a sentence there; reword one of them. It is a warning, not an error, because a transcript punctuated differently may still place the beat.

## Rich text

Titles, headlines, `desc` and `value` fields accept two marks:

- `{braces}` paint words in the accent colour: `"Save clips where {you already work.}"`
- `` `backticks` `` set words in mono, for things a person types: ``"Say `add this`"``

## Cues

Any element with a `cue` enters on that word of its own line:

```json
{ "word": "bookmarks", "nth": 1, "offset": 0 }
```

- `word` is matched as a prefix, ignoring case and punctuation (`"tldr"` matches "TL;DR").
- `nth` picks a later occurrence in the same line; `offset` adds seconds.
- Leave the cue out and the element is spaced evenly across its line.
- A cue word that is not in that line's `vo` produces a warning and falls back to even spacing. Choose the word that names the thing on screen.

## Scene kinds

Content kinds share `kicker` (small mono label) and `title` (rich, 1–2 lines; keep under about 45 characters); in `picture` and `clip` both are optional.

In the landscape layout, `list`, `card`, `chat`, `steps`, `image` and `code` put the kicker and title in a column beside the body, `grid`, `media` and `screen` put them above a body laid out across the width, and `hook` and `cta` stay centred. `picture` and `clip` fill the frame in both layouts, their words at the foot.

| kind | Fields | Good for |
| --- | --- | --- |
| `hook` | `headline`, `headlineCue?`, `sub?`, `subCue?`, `cover?`, `storyCover?` | First beat: logo, big promise. It doubles as the cover, drawn as a poster on the brand `accent` with rings, the logo on a disc and `brand.name` in a pill: in the first beat it is fully shown from frame 0. Then it moves: rings ripple out from the logo, the stripes drift, the dashed ring turns, and on `headlineCue` the words and the logo swell in turn while each `{accent}` word gets a highlighter mark. `cover` gives this video its own poster: `style` is the composition (`poster` default, `blueprint`, `burst`, `split`, `orbit`; the visuals skill describes each), `fill` (`accent` default, `ink`) the poster's colour, with the figure in a light accent on ink, and `flip: true` moves the figure to the other side (portrait: every style but `burst`; landscape: `poster` and `split`). The visuals skill's `cover.mjs` picks all three from the video's prompt. Square frames keep the poster's compact layout. Video only: the deck's hook slide is unchanged. `storyCover` instead names a `cover.json` beside `short.json` (the cover skill's file) and opens the video on the story's own cover: its art fills the frame with its camera (`motion.move` `in` pushes in, `drift` pans, `still` holds; from rest at frame 0), its subject stands over it, a scrim in the brand `ground` rises under the headline and sub, and the brand mark and the cover's `kicker` run along the top. In the video the cover always wears this video's brand; a brand named in `cover.json` applies to its standalone stills only. The headline and sub keep their cues, so set the headline to the cover's title for the thumbnail and the opening to match. The deck's hook slide carries the art, subject and words too. Not with `cover`. |
| `list` | `items[]`: `icon`, `title`, `desc?`, `cue?` (2–4 items) | Problems, features, reasons. |
| `card` | `card`: `title`, `cue?`, `meta?`, `metaCue?`, `rows[]` (`label`, `value`, `cue?`), `tags?`, `tagsCue?` | Showing an artifact or result and what it holds. |
| `chat` | `turns[]`: `from` (`"you"` or `"app"`), `text`, `cue?` (2–4 turns) | Plain-language commands and replies; "you" turns type themselves out. |
| `steps` | `steps[]`: `title`, `desc?`, `cue?` (2–4), `result?`: `text`, `cue?` | A how-to. |
| `grid` | `tiles[]`: `icon`, `label`, `cue?` (2–6; two columns, three in landscape) | Integrations, destinations, options. |
| `media` | `mediaCue?`, `moments[]`: `time`, `label`, `cue?` (2–4) | Video or audio features. |
| `image` | `src`, `alt`, `imageCue?`, `caption?`, `captionCue?` | A real picture: a screenshot, photo or drawn diagram. `src` is a PNG or JPEG (`.png`, `.jpg`, `.jpeg`; SVG and WebP are rejected, so turn a diagram into a PNG first), relative to `short.json`; `check` fails naming the field when the file is missing or isn't really a PNG or JPEG, such as a renamed WebP or a truncated download. `alt` is required: it says what the picture shows and becomes the deck's alt text. `caption` is one line of about 40 characters. The picture fills the space the title leaves (under it in the portrait layout, beside it in the landscape one), letterboxed on the `card` colour and never cropped, and pops in on its cue. It keeps at least a third of the frame's short side, so in a square or 4:5 frame a scene with a long title shrinks to fit, with a warning; the video uses a copy at most 2160 px on the long side, the deck a full-size copy, both without the picture's metadata. Pictures come from the visuals skill. |
| `picture` | `src`, `alt`, `camera?` (`move?`, `amount?`, `cue?`), `kicker?`, `title?`, `titleCue?`, `caption?`, `captionCue?` | An illustrated beat (illustrated mode only): one picture fills the whole frame, cropped to it, and the camera moves across it. `camera.move` is `in` (push in, the default), `out` (pull out), `left` or `right` (pan, bringing that side of the picture into view), `up` or `down` (tilt), or `still`; `camera.amount` is `subtle` (6%), `medium` (12%, the default) or `strong` (20%); the move runs from the beat's start, or from `camera.cue`'s word, to its end, eased. `src` and `alt` follow the `image` rules. `title` and `caption` are optional words set low on the picture over a dark scrim (above the Shorts captions in portrait), in white with accents lifted toward white; leave both out for a picture with no words. `kicker` shows only with a `title`. The video keeps a copy at most 2880 px on the long side, enough for a 1.2× zoom; the deck covers the slide with the picture cropped to its shape, the title and caption on a dark band. Pictures come from the illustrate skill (`../../illustrate/SKILL.md`), which also keeps the shot list in `shots.md`. |
| `clip` | `src`, `alt`, `startCue?`, `shade?`, `kicker?`, `title?`, `titleCue?`, `caption?`, `captionCue?`, `cards?` (`icon?`, `title`, `desc?`, `cue?`), or `html?`, `css?`, `cues?`, `points?` | A local MP4 fills the whole frame, cropped to it, and plays behind the words. `src` is relative to `short.json`; `check` fails naming the field when it is missing, is not an `.mp4` or holds no video. `alt` is required. It plays from the beat's start, or from `startCue`'s word (showing its first frame until then), then holds its last frame; a longer clip is cut off where the beat ends. Its sound is ignored, and it does not loop or change speed. On top, each entering on its cue: `kicker` (only with a `title`), `title`, `caption` and up to four `cards`, or your own `html` under the html beat rules, not both. `clip`, `title`, `caption` and `card0`… are reserved cue names. A dark shade keeps them readable unless `shade` is `false`. `check`, `stills`, `video` and the deck need ffmpeg and ffprobe. The deck shows the clip's last frame with the words over it (`points` as bullets for `html`). The [depth](../../depth/SKILL.md) skill renders 3D clips for this beat. |
| `screen` | `src`, `alt`, `focus[]` (`box`, `cue`, `mark?`, `move?`, `zoom?`, `label?`; 1–6), `blur?`, `screenCue?`, `caption?`, `captionCue?` | A software how-to: one real screenshot the camera moves across, so a small control fills the frame when the narrator names it. See [Screen beats](#screen-beats). |
| `code` | `file`, `lang?`, `code[]` (`text`, `op?`, `n?`, `focus?`; 1–16, best 5–8), `codeCue?`, `focusCue?`, `review?` (`initials`, `text`, `line?`, `cue?`), `caption?`, `captionCue?` | Code that types itself out in an editor card: a pull request's change, selected code, a snippet from a session. Made by the codecast skill (`../../codecast/SKILL.md`). `file` names the editor tab and picks the highlighting by its extension unless `lang` names the language (`ts`, `py`, `go`, `sql` and so on). Each line's `text` is one line of code, tabs shown as two spaces. `op` `"del"` marks a removed line: on `codeCue` it tints red, is struck through and folds away. `op` `"add"` marks an added line: after the removals it opens and types itself out, character by character with a block caret, in order, then tints green. A line with no `op` is unchanged context. When no line has an `op`, every non-blank line types itself out in turn, for a snippet with no diff. Typing runs about 0.03 s a character and never longer than 4 s in all, so give the beat narration after `codeCue` to cover it; `check` and the render warn when the typing would run past the beat. `n` is the line number shown in the gutter, from the file. `focus: true` lines get the spotlight on `focusCue` and the other lines dim to 40%; `focusCue` needs at least one focus line. `review` pins a review comment: the reviewer as 1 to 3 `initials` only (never a name or a face), the comment paraphrased in one line as `text`, and `line` the `n` it is about (or a 1-based position when no line has an `n`), which gets the initials badge. The code is set in `brand.fonts.mono` at 40 px down to 28 px to fit the longest line, never smaller: about 42 characters fit in portrait and 48 in landscape, and a longer line is cut with an ellipsis, so wrap or shorten lines before they reach the beat. The deck draws the change as a still diff: removed lines struck through on a red band, added ones on a green band, and the review below. |
| `html` | `kicker`, `title`, `html`, `css?`, `cues?`, `points?` | A beat the fixed kinds cannot express: a freely designed layout. See [Custom html beats](#custom-html-beats). |
| `cta` | `headline`, `sub?`, `subCue?`, `pill?` (`icon`, `text`, `cue?`), `follow?`, `followCue?` | Last beat: where to get it, follow prompt. |

Icons are Feather names from `react-icons/fi`: `FiLayers`, `FiBookmark`, `FiFileText`, `FiFolder`, `FiGithub`, `FiTerminal`, `FiGlobe`, `FiHardDrive`, `FiBookOpen`, `FiMessageSquare`, `FiSearch`, `FiCode`, `FiEdit3`, `FiPlay`, `FiZap`, `FiShield`, `FiClock`, `FiUsers`, and the rest of the set.

## Screen beats

`screen` shows one uncropped screenshot and moves the camera to a control on a word of the narration. Use it for any beat whose point is "look here on this screen"; a wide desktop capture is otherwise unreadable in a 9:16 frame.

```json
{
  "kind": "screen",
  "kicker": "The top of the page",
  "title": "She taps the {top Back}",
  "src": "images/01-top-back.png",
  "alt": "The Welcome Desk page, with a Back button at the top right",
  "blur": [[212, 96, 340, 28]],
  "focus": [
    { "box": [1040, 275, 65, 26], "cue": { "word": "Back" }, "mark": "tap", "label": "Top Back" }
  ],
  "caption": "Back, beside the Welcome Desk heading",
  "captionCue": { "word": "beside" }
}
```

- `src` and `alt` follow the `image` rules (PNG or JPEG, `alt` required). Give the whole screenshot, uncropped: the beat starts on all of it, at the width of the area under the title, so the viewer sees where they are before the camera moves. A screenshot taller than that area starts at its top.
- A box is `[x, y, width, height]` in the screenshot's own pixels, from its top left corner. Measure it on the file, not on a scaled preview. `check` fails naming the field when a box runs outside the picture: `lines[2].scene.focus[0].box: [1250, 275, 65, 26] runs outside the picture, which is 1280×727`.
- `focus` is the camera's path, 1 to 6 stops in order. Each stop has a `box` around the control and a `cue` whose word is in this beat's `vo`; `check` fails when it is not (`focus[0].cue.word: "Forward" is not in this beat's vo`), because the camera moves on a word the narrator says. Split a longer flow across beats.
- `move` is `zoom` (the default) or `scroll`. A zoom eases over 0.6 seconds until the box spans half the area on its tighter side, so a control wider than it is tall is at least a third of a 9:16 frame's width. The zoom stops at 20 times the starting size, and before the box would pass the area's edges; `zoom` sets a fixed size instead, as a multiple of the starting size (`2` is twice as large, 1 to 20). A `scroll` keeps the size and slides the page up or down over 0.8 seconds until the box is in view, the way a person scrolls: put a zoom before it, since a screenshot that fits the area has nowhere to scroll.
- `mark` is `ring` (the default: an accent ring with a white halo draws around the box 0.2 seconds after the camera settles), `tap` (the ring plus one ripple from the box's centre) or `none` (the camera moves and nothing is drawn, for a stop on the way). A ring leaves when the camera sets off for the next stop. `label` names the control for the deck's ring shape.
- `blur` is a list of boxes blurred in the copy of the screenshot the engine makes, before the page, the stills, the video or the deck see it; a screenshot with transparency is set on white when it has blur boxes. Blur every email address, personal name, token and account number on the screen.
- `screenCue` is the word the screenshot appears on (by default it follows the title); `caption` is one optional line under it.
- The beat paints no background, so `theme.wash` shows around the screenshot. The deck's slide shows the screenshot where the camera ends, cropped the same way, with the last stop's ring as a shape.

## Custom html beats

`html` draws the model's own markup full-bleed on the stage, so a beat can look like a modern web screen instead of a template. The brand row is not added; the fragment owns the whole frame.

With `theme.wash` on, give the beat's full-frame element a transparent background (`.st-frame{background:transparent}` when a style kit is in use), or it hides the cover wash every other beat shows. `stills` and `video` print `warning: scene N (html) covers the cover wash` when it does.

- `html`: a fragment, no `<html>` or `<body>`. `css`: its styles, scoped to this beat (nesting is allowed). Use the theme through `var(--ground)`, `--card`, `--chip`, `--rule`, `--ink`, `--muted`, `--accent`, `--hl`, `--panel`, `--panel-ink`, and the fonts `"Sans"` and `"Mono"`.
- The container is a size container: use `cqw` and `cqh`, and `#stage.wide` for the landscape frame. `--safe-x`, `--safe-t` and `--safe-b` give the margins that keep text clear of the Shorts captions and buttons, for example `padding: var(--safe-t) var(--safe-x) var(--safe-b)`.
- Motion: put `data-fx` (`up pop left right fade drawX drawY type draw write pulse`; `pulse` is not an entrance: the element stays shown and swells on its cue), `data-cue`, `data-delay`, `data-dur` and `data-spot` on elements. Every `data-cue` other than the reserved `start` and `line` (the beat's first word) needs an entry in `cues`: `{ "name": { "word": "idea", "nth": 1, "offset": 0 } }`, with the word in this beat's `vo`.
- Annotations: handwritten notes and arrows that label something just after it lands. `draw` strokes an SVG shape end to end (put it on a `<path>`, or on an `<svg>` to draw every shape inside); give the shape `fill="none"` and a `stroke`. Every subpath in one `<path>` draws at the same time, so draw an arrowhead as its own `<path>` with a later `data-delay`. `write` reveals text left to right like a pen. The `st-note` class sets the handwriting face (`"Hand"`, Caveat) in the `muted` colour at 1.15em; a kit or the beat's `css` can restyle it. Cue a note on the same word as its target with `data-delay` of about 0.3 to 0.5, keep each to two or three words, and give `draw` and `write` a `data-dur` of 0.3 to 0.6. For example: `<svg viewBox="0 0 100 40"><path d="M2 38 C30 0, 70 0, 98 20" fill="none" stroke="var(--muted)" stroke-width="3" stroke-linecap="round" data-fx="draw" data-cue="id" data-delay="0.3" data-dur="0.5"/></svg><span class="st-note" data-fx="write" data-cue="id" data-delay="0.6" data-dur="0.4">its own ID</span>`.
- `{{icon:FiName}}` becomes an inline Feather icon in the current text colour, in a `.oc-icon` span sized `1em`; set `font-size` on it or its parent to resize.
- Class names are yours: the fixed kinds' styles are scoped to their own scenes, so `.tag`, `.card` or `.row` in an html beat carry no template styling. Only `h1` and `h2` margins are reset. Images may only be `logo.png` or `data:image/` URIs, and an SVG `href` only a `#reference`.
- Never hand-draw a person or character in SVG or CSS ([Drawn or generated](../../visuals/references/image-routing.md#drawn-or-generated)).
- `check` parses the fragment and allows only listed elements and attributes: layout and text tags (`div`, `p`, `h1`–`h6`, lists, `strong`, `code`, `figure`, `img` and similar), tables, and static SVG (shapes, `text`, `use`, gradients, masks, filters; an exported SVG may keep its `xmlns`), with `class`, `id`, `style`, `data-*`, `aria-*` and the usual SVG presentation attributes. Anything else is refused, including `<script>`, `<style>`, `<a>`, `<iframe>`, `<form>`, SVG `<animate>` and `<set>`, `on…` handlers, `srcset`, comments that never close and `<!DOCTYPE>` or CDATA. `css` and inline styles may not use `transition`, `animation`, `@keyframes`, `@import` or `url()` other than `data:`. Motion must come from `data-fx`, which keeps frame capture deterministic. A URL written as text is fine.
- Deck: the slide shows `kicker`, `title` and `points` (plain bullets); the designed layout exists only in the video.
- Keep every element inside the frame, decorations included. The fit guard measures every element's box, even one clipped by `overflow:hidden`, so a blob placed half off the frame shrinks the whole beat. Draw such shapes as `radial-gradient` backgrounds on a full-frame element instead.

### Fill the frame

A vertical Short has a lot of height. An html beat whose cards stop halfway down leaves dead space under them for the whole time its narration plays, so every html beat runs from the top of the safe area to the bottom of it.

- Give the beat one graphic that carries its idea, and let it take the height that is left: `flex: 1; min-height: 0` on it, with `justify-content: flex-start` on `st-frame`. Pick the graphic from what the line says:
  - a comparison of amounts: one column split in proportion, or tall columns side by side (`flex: 56` against `flex: 18`, or a `height` in %), drawn with `drawY` on each amount's cue word
  - a sequence or a handoff: cards joined by connector lines that grow (`flex: 1` lines, `drawY`) into large tiles for the last step
  - a record or history: the entries on a timeline spine that draws down through the beat
  - a count of people or things: that many icons in a row, popping in one after another
  - two statements: two large panels with a big icon each, sharing the height
  - a live view or a product screen: a mock of the screen itself, large
- The safe-area variables already keep text clear of the Shorts captions and buttons. Never add to them (`calc(var(--safe-b) + 150px)`): the kit centres the content in what is left, so extra padding only pushes everything up.
- Keep the lower part of a full-frame background `transparent` rather than `var(--ground)`, so a `theme.backdrop` shows through it. The kits paint `st-frame` with `var(--ground)` across the whole frame, so override that too, for example `.st-frame{background:linear-gradient(180deg,var(--chip),transparent 55%)}`.
- `stills` and `video` measure how much of the safe area's height each portrait html beat spans and write it to `build/fit.json` as `fill`. Text, pictures and anything with a visible fill or border count; a wrapper that paints nothing (no fill, transparent borders) does not, however far it stretches. Any `background-image` counts, even a gradient whose stops are all transparent, so don't put one on a wrapper. Neither does an element covering 90% or more of the frame's width and height, because that is a background: a painted full-frame wrapper still gets the warning if its content stops short, so give the graphic inside it the height. Landscape beats are not measured, because the kits set their head beside their body there. Under 0.9 prints `warning: scene N (html) spans N% of its safe area's height`: redesign that beat as above and run `stills` again. A beat the fit guard shrank (the `shrunk to` warning) gets only that warning, because it is overfull, not empty.

### Style kits

A style kit styles a shared set of class names, so a beat written with them takes the look of `theme.htmlStyle` and keeps it in both layouts. Pick a kit per Short; a beat's own `css` still applies on top and wins over the kit.

| Kit | Look |
| --- | --- |
| `basic` | The brand's own colours: a numbered list with hairline rules and one accent. The default. |
| `organic` | Warm paper, sage and clay, soft blob shapes, staggered rounded cards. |
| `indie` | Zine paper with halftone dots, heavy uppercase type, a taped kicker, tilted cards with hard ink shadows. |
| `neon` | Midnight ground with violet and teal glows, gradient headline, frosted cards with gradient icon tiles. |
| `corporate` | A navy header band (a side panel in landscape), white body, ruled kicker, numbered rows with an accent bar. |

The markup every kit styles. Leave out what a beat does not need; each kit shows or hides `st-num` and `st-icon` itself:

```html
<div class="st-frame">
  <div class="st-head">
    <p class="st-kicker" data-fx="fade" data-cue="start">How it works</p>
    <h2 class="st-title" data-fx="up" data-cue="start" data-delay="0.15">Three steps to <span class="st-hi">a finished video</span></h2>
  </div>
  <div class="st-list">
    <div class="st-item" data-fx="up" data-cue="plan" data-spot>
      <span class="st-num">01</span><span class="st-icon">{{icon:FiEdit3}}</span>
      <div><b class="st-label">Plan</b><small class="st-desc">Beats, lines and cue words</small></div>
    </div>
  </div>
</div>
```

`st-frame` fills the frame and keeps the safe area; `st-head` holds `st-kicker` and `st-title`, with `st-hi` marking the accent words; `st-list` holds 2–4 `st-item`s. In the landscape frame every kit puts `st-head` beside `st-list`.

Your own kit: copy `engine/styles/basic.css` next to `short.json`, change it, and set `"theme": { "htmlStyle": "my-style.css" }`. `check` holds it to the same rules as a beat's `css` and fails naming `theme.htmlStyle`. Size everything in `calc(N*var(--u))`: the kit sets `--u` to `1cqw` in the portrait frame and `1cqh` in the landscape one (`.wide & .st-frame{--u:1cqh}`), so text keeps its pixel size in both. Rotate with the `rotate` property, not `transform`, which `data-fx` animates.
