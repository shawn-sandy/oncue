# Writing a motion scene

A scene is one HTML page at the video's exact size. The script loads the brand's fonts (`Sans`, `Mono`) and sets each brand color as a CSS variable (`var(--accent)`, `var(--card)`, `var(--ink)` ...). Do not set your own colors or fonts.

## Rules

- **Every frame depends only on `t`.** Set everything from `t` inside `window.renderAt(t)`, so frames can be drawn in any order. `Math.random`, clocks and timers throw; CSS animations and transitions are turned off.
- **Nothing from the internet.** Requests are blocked and fail the scene.
- **Settle.** Every movement finishes by `SCENE.settle` (half a second before the end). The last frame is a finished picture, because the deck shows it.
- **Stay readable.** Keep text inside `SCENE.safe`: on a vertical video the bottom 360 px (at 1080 wide) belong to the Shorts captions and buttons.
- **Lines beside labels, not through them.** Draw connectors edge to edge, as SVG, so the layout check can see them.
- Put a diagram the camera moves through inside `<g data-camera>`: parts out of view are fine until the last frame, so end on a view that shows them all.
- A scene should also look right at 16:9 when the video is widescreen: choose positions from `SCENE.portrait`.

## What the page is given

| Name | Holds |
| --- | --- |
| `SCENE.width`, `SCENE.height`, `SCENE.portrait` | the frame |
| `SCENE.seconds`, `SCENE.settle` | the beat's length, and when movement must be done |
| `SCENE.cues` | seconds from the start of the beat, by cue name |
| `SCENE.safe` | `x`, `right`, `top`, `bottom` margins in pixels |

## Helpers (`M`)

All are pure functions.

| Call | Gives |
| --- | --- |
| `M.p(t, "cue", dur)` | eased 0 to 1 from that cue (or a time in seconds), finished by `settle` |
| `M.draw(path, p)` | **flow**: draws the first `p` of an SVG path |
| `M.along(path, p)` | **flow**: the point `p` of the way along it, for a dot or packet |
| `M.camera(svg, boxA, boxB, p)` | **camera**: the `viewBox` between two `[x, y, width, height]` boxes |
| `M.count(a, b, p, format)` | **count-up**: the number between `a` and `b`, as text |
| `M.morph(dA, dB, p)` | **morph**: path data between two closed shapes |
| `M.lerp`, `M.ease`, `M.clamp` | the usual |

Samples of all four are in [examples/scenes](../examples/scenes/flow.html): `flow.html`, `camera.html`, `count.html` and `morph.html`.
