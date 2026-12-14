# cover.json

One story cover. Paths are relative to `cover.json`. The engine checks every field and names the one to fix.

```json
{
  "style": "cinematic",
  "title": "Nine minutes {to spare}",
  "kicker": "Story 04",
  "tagline": "A commuter, a cancelled train, and the app that found another way home.",
  "cta": "Watch the Short",
  "art": { "src": "images/cover-art.png", "alt": "A city skyline at dusk with a huge orange clock setting behind it.", "focus": [0.5, 0.55] },
  "subject": { "src": "images/cover-subject.png", "alt": "A runner in silhouette, mid-stride." },
  "formats": ["9:16", "4:5", "1:1", "16:9"],
  "motion": { "move": "in", "amount": "subtle", "seconds": 6 }
}
```

A worked example, with art, lives in the engine at `examples/story-cover/`.

| Field | Required | What it does |
| --- | --- | --- |
| `style` | yes | The layout. `cinematic`: the art full-bleed, a scrim in the ground colour rising under a heavy title at the foot (on the left in 16:9), brand mark and kicker along the top, CTA pill at the foot |
| `title` | yes | The story's title. `{braces}` mark accent words, drawn in the accent colour. The engine shrinks it (to 70% at most) and warns when it does not fit |
| `kicker` | no | A short label in a pill at the top right, such as a series name or "Story 04" |
| `tagline` | no | One line under the title. `{braces}` work here too |
| `cta` | no | The call to action on the accent pill, such as "Watch the Short" |
| `art.src`, `art.alt` | yes | The plate: a PNG or JPEG, square and at least 2160 px for every crop; at least 1080 px on the short side or the engine warns. `alt` says what it shows in one sentence |
| `art.focus` | no | `[x, y]` from 0 to 1: the point every crop keeps in frame and the camera pushes toward. Default the centre |
| `subject` | no | A PNG with a transparent background, layered over the plate: centred at the foot in tall and square frames, on the right in 16:9. It floats in the loop |
| `formats` | no | Any of `9:16` (1080×1920), `4:5` (1080×1350), `1:1` (1080×1080), `16:9` (1920×1080). All four when left out. `--formats` on the command line overrides it |
| `motion.move` | no | `in` (push in and back, the default), `drift` (slide sideways and back) or `still` (the art holds; nothing moves) |
| `motion.amount` | no | `subtle` (6%, the default), `medium` (12%) or `strong` (20%) |
| `motion.seconds` | no | The loop's length, 2 to 20 (default 6). The loop starts and ends at rest, on the still |
| `brand` | only without `short.json` | A standalone cover's brand: `name`, `logo` (square PNG), `colors.ground`, `colors.ink`, `colors.accent` (`#rrggbb`), `fonts.sans` (an installed `@fontsource` package, such as `plus-jakarta-sans` or `inter`), and optionally `art`, the art style for its generated pictures (as `brand.art` in the spec reference). With a `short.json` beside it and no `brand`, the cover takes that spec's brand. When a video opens on the cover (`storyCover`), the video's brand always applies inside it |

Contrast: the title is ink on the ground scrim, so the engine warns when ink on ground is under 4.5:1 or accent on ground under 3:1.

A video opens on this cover when its hook beat sets `"storyCover": "cover.json"` (spec reference, `../../storyboard/references/spec.md`); `cta` and `formats` apply to the stills only.

Outputs: `cover/cover-9x16.png` and so on beside `cover.json` (or `--out <folder>`), and with `--motion` a silent H.264 loop `cover-<format>.mp4` per format.
