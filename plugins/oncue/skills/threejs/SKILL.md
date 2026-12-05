---
name: threejs
description: Give an OnCue explainer, a vertical Short or a 16:9 YouTube video, Three.js 3D effects on its own cards - each scene swings in on a hinge in depth and its cards, rows, steps and tiles tip up into place on their cue words - over a simple, subtle 3D background of slowly turning points. Sets theme.transition and theme.backdrop in short.json; changes no narration, so it is safe after the voiceover. Use when the user asks for 3D effects, 3D card entrances or transitions, a 3D or WebGL background, or Three.js in an explainer.
compatibility: 'Writable project files. Node.js 22+ and the bundled engine copy with three installed; Playwright with a launchable Chromium (software WebGL is enough) to render stills and video.'
argument-hint: '[cards, background or both] [path to short.json]'
---

# Three.js effects

3D here works on the cards the storyboard already has. It adds no pictures, objects or illustrations of its own: the cards stay the subject, and depth only shapes how they arrive and what sits quietly behind them. Both effects are video only; the deck is unchanged.

Without shell or a browser, make the `short.json` edit, say the frames are not rendered, and never claim an unrendered effect is verified.

## The two settings

Edit the `theme` object in `short.json` (add it if it is missing). Change nothing else.

| Want | Set | What the video does |
| --- | --- | --- |
| 3D card entrances | `"transition": "3d"` | Each scene swings in from the side on a hinge, set back in depth, and the one before swings away. Inside it, every card that slides, rises or pops in (list rows, card rows, chat bubbles, steps, tiles, pills) tips up from a 3D angle into place on its cue word, then sits flat. |
| A subtle 3D background | `"backdrop": "drift"` | A sparse field of soft points in the brand's `accent` and `highlight`, turning slowly in depth behind fixed cards. No camera travel, no pulse on cue words and no card tilt, so nothing in it competes with the content. |

Use both together for the full effect: `"theme": { "transition": "3d", "backdrop": "drift" }`. Either works alone.

- `transition` takes one value, so `3d` replaces `fade` or `blur`. Say so if the person had `blur`.
- `backdrop` `space` and `calm` are the louder options, in [effects](../effects/SKILL.md): a camera that flies between scenes and a field that pulses on every cue. Offer them only when the person asks for more motion, never as the default for this skill.
- The backdrop draws WebGL on every frame, so rendering takes longer than without it.

## Rules

- **Change no `vo`.** These are theme keys only, so they are safe after the voiceover.
- **No 3D pictures.** Do not make image beats, PNG illustrations or decorative 3D objects. If the person asks for a 3D illustration of something, say this skill animates the cards in 3D and offers no illustrations, and offer [visuals](../visuals/SKILL.md) for a real picture.
- **Motion stays a pure function of time.** Never add scripts, CSS `transition` or `animation` to `html` beats to imitate the effect; `check` refuses them.

## Check it

From the engine copy (set up as in [explainer-video](../explainer-video/SKILL.md)):

```bash
node dist/cli.js check /abs/path/short.json
node dist/cli.js stills /abs/path/short.json --at <seconds>
```

Pick `--at` a few tenths of a second after a cue word so a card is caught mid-tip, and one a second later so it has settled. Look at both: the tipping card is turned, the settled one is flat and sharp, and the background points are faint enough that the text reads at phone size. Then open the review page with [preview](../preview/SKILL.md), or render the video with [animate-short](../animate-short/SKILL.md).

Report which keys changed, from what to what, and which stills you looked at.
