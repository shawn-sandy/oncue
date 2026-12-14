---
name: host
description: Design an on-screen presenter for an OnCue project and render its talking-head clip for a vlog, a vertical Short or a 16:9 YouTube video. Each project designs its own host once (photoreal or illustrated, from a short brief, picked from a few generated portraits, with its own voice) and reuses it in every video; then the skill lip-syncs the host to the recorded voiceover with Creatify Aurora through the ElevenLabs connector, after showing the credit cost. Use when the user wants a presenter, host, avatar or talking head, such as "add a host to this vlog", "design a presenter for this project", "make the host talk" or "use a different host".
compatibility: 'ElevenLabs creative tools (image generation, voices, video generation with creatify-aurora-2, creatify-aurora or heygen-avatar6) for generated hosts; Node.js 22+ for the bundled scripts. A supplied portrait or a supplied talking clip skips that generation.'
argument-hint: '[design | render] [path to project or video folder] [host brief]'
---

# Host

Give a project its own on-screen presenter and make it speak the video's voiceover. The host is optional: a vlog without one plays as voiceover over OnCue's scenes, and nothing in this skill runs unless the person asks for a host or a story says `host: generated`.

Two steps, each its own request:

1. **Design** the host once per project: look, style, portrait and voice, saved in `projects/<project>/host/`.
2. **Render** the host for a video: one talking-head clip of the recorded voiceover, saved beside `short.json`.

The engine draws the clip: full frame on beats with `role: "host"`, in a round bubble on `role: "broll"` beats, and not at all on beats with no role (`host` and `role` in the [spec reference](../storyboard/references/spec.md)).

## Files

| File | Where | What |
| --- | --- | --- |
| `host/host.json` | project folder | The host: name, brief, style, portrait, voice, model. One per project. |
| `host/host.png` | project folder | The chosen portrait, front-facing, the frame of the project's format. |
| `host/options/` | project folder | The portraits not picked, kept so a later "use the second one" works. |
| `host.mp4` | video folder, beside `short.json` | The talking clip: the host speaking the whole voiceover. |
| `host-clip.json` | video folder | What the clip was made from, so a stale clip is never used. |

`host/host.json`:

```json
{
  "name": "Rafa",
  "brief": "Late twenties, friendly, casual hoodie, home studio with soft light",
  "style": "photoreal",
  "image": "host.png",
  "voiceId": "<from creative_list_voices or creative_save_designed_voice>",
  "voiceName": "Sean - Conversational",
  "model": "creatify-aurora-2",
  "source": "generated",
  "disclose": true
}
```

`style` is `photoreal` or `illustrated`. `model` is `creatify-aurora-2` (default, voiceovers up to 59.7 seconds), `creatify-aurora` (longer voiceovers, up to 5 minutes) or `heygen-avatar6` (the fallback when Aurora's motion or look is not good enough). `source` is `generated`; `recorded` is reserved for a later version where the person films themselves. `disclose` records whether the person wants the video to say its presenter is AI-generated (on by default). Until the engine draws a disclosure itself, put "AI-generated presenter" in the video's description, or in the cta's `follow` line when the person agrees.

## Rules for every host

- **Never a real person.** A host is never modelled on a real, named person's face, voice or likeness, a celebrity, or a photo of someone the person does not have permission to use. Read the brief before generating; when it names or describes a real person, say you cannot make that host and offer an invented one. A person may use their own photo as the portrait when they say it is them.
- **Credits first.** Every generation spends the person's ElevenLabs credits. Price a run with `estimate_only` before a talking clip and wait for a yes. Never call a generation tool again to retry; that charges again.
- **One flow per video.** Call `creative_create_flow` first and pass its `flow_id` to every call for that video, so the portrait, the audio and the clip can be connected.
- **Model ids and voice ids only from the tools.** Read `creative_get_model_guide` before prompting a model for the first time in a session.

## 1. Design the host

Find the project folder (`projects/<project>/`, or the video folder's parent's parent). When `host/host.json` already exists, the project has a host: show its name, style and portrait, and redesign only when asked. A redesign keeps the old files under `host/previous-<date>/`.

### The interview

Ask only what the request leaves open, at most three questions, multiple choice with the question tool when the session has one:

1. **Style:** photoreal (a lifelike presenter) or illustrated (a drawn character that fits OnCue's illustrated videos).
2. **The host:** a short brief in the person's words: age range, look, clothing, setting, energy. Offer two or three briefs that fit the project's subject and story tone, plus "describe your own".
3. **Voice:** keep the voice the project's voiceovers already use (read the latest `voiceover` note in `NOTES.md` or ask), pick another from `creative_list_voices`, or design a new one.

With nobody to answer, use the story's tone, a photoreal host with a brief that fits the subject, and the project's current voice; say which you chose.

### The portrait

1. Write one image prompt from the brief and the style, using [the portrait guide](references/portrait.md). It is a single front-facing presenter, shoulders up, looking into the lens, mouth closed, plain backdrop, no text, framed for the project's format.
2. `creative_generate_image` once, at the default four variations. Say which model and what it cost.
3. Show the four and ask which one. Every option stays in `host/options/`; the pick becomes `host/host.png`.
4. Download with the voiceover skill's script (`../voiceover/scripts/download.mjs <url> <file>`). When the sandbox cannot reach the file host, say so and ask the person to download the chosen portrait from the ElevenLabs flow and attach it; never try another tool to get around a refused download.

A portrait the person supplies skips generation: check it shows one face, front-facing, well lit, at least 512 px on the short side, and ask where it came from when it is a real person.

### The voice

- An existing voice: `creative_list_voices` filtered by the brief (gender, age, accent, use cases `social_media` or `conversational`). Pick one that fits and say which; never invent an id.
- A new voice: `creative_design_voice` with a description from the brief and one line of the project's narration in its language, then `creative_save_designed_voice` with the person's pick.

Record the voice in `host.json`. From then on the [voiceover](../voiceover/SKILL.md) skill uses the host's voice for that project's videos, so the face and the voice match.

Write `host/host.json` and tell the person: the host's name, style, portrait, voice, and what the design cost.

## 2. Render the host for a video

The clip lip-syncs the portrait to the video's recorded voiceover, so record the voiceover first. The clip covers the whole voiceover in one take: one consistent performance, and the engine shows only the parts it needs. Rendering only the host beats would mean cutting the audio into separate files and uploading each, with a new performance per beat.

1. **Check what exists.** The video folder needs `short.json`, `voiceover.mp3` and `words.json`, and the project needs `host/host.json`. Run `node <skills>/host/scripts/host-clip.mjs check <video folder>`: it prints `current`, `stale` (the voiceover or the host changed since the clip was made) or `missing`. A current clip is reused; never render again without being asked.
2. **Pick the model.** `creatify-aurora-2` when the voiceover is 59.7 seconds or less, otherwise `creatify-aurora`. Use `host.json`'s `model` when the person set one.
3. **Put the inputs on one flow.** `creative_create_flow`, then the portrait and the voiceover as reference nodes: `creative_attach_reference_file` for a file at a reachable URL or attached to the conversation, or `creative_upload_flow_reference` for a file on the person's computer (it stays empty until they pick the file; confirm with `creative_get_flow` before running). When the voiceover was generated on an ElevenLabs flow in this session, pin the chosen take with `creative_add_flow_asset_node` on the new flow instead of uploading it.
4. **Write the prompt** by [the portrait guide](references/portrait.md)'s clip section: the visual context and the performance, never the words (those come from the audio).
5. **Price it.** `creative_generate_video` with `estimate_only: true`, `connect_from` the portrait and audio nodes. Tell the person the credit cost and the length, and wait for a yes.
6. **Generate once**, the same call without `estimate_only`. Then one `creative_get_flow_run_status` call when the result is needed; never poll in a loop.
7. **Save it.** Download the clip to `host.mp4` with the voiceover skill's download script, or ask the person to attach it when the file host is refused. Then run `node <skills>/host/scripts/host-clip.mjs record <video folder> --model <model> --flow <flow_id>` to write `host-clip.json`.
8. **Check it.** `ffprobe` the clip: its length should be within half a second of `voiceover.mp3`. Look at a frame from the start, middle and end for a stable face and a moving mouth. Report what you saw.

A talking clip the person supplies (`host.mp4` they recorded or made elsewhere) skips steps 2 to 6; record it with `--model supplied`.

9. **Put it in the video.** Add `"host": { "clip": "host.mp4" }` to `short.json` (with `"bubble": "top-left"` or `"none"` when the person wants), and check every beat has the `role` the storyboard gave it; a beat with no role shows the scene alone. Run `check`, then the voiced stills (`stills --words --audio`) so the person sees the host on the review page before the video renders. Changing `host` or `role` changes no narration, so it is safe after the voiceover.

End with: the host, the clip's length, what it cost, whether it is current, and which beats show it full frame and which in the bubble.

## When the voiceover changes

A new voiceover makes the clip stale: `check` says so, and the clip must be rendered again before the engine uses it. Say this, with the cost, before recording a new voiceover for a video that has a host.

## Prototype: a puppet host

`scripts/puppet.mjs <words.json> <out.mp4>` makes a free host clip with no generation: an illustrated presenter whose mouth opens on each spoken word (from the voiceover's word timings) and whose eyes blink. It writes a `host.mp4` the engine draws like any other clip. It is a prototype: the drawing is a placeholder, and the plan is generated poses in the project's style (mouth closed, small, wide; eyes open, blinking) for a few cents once per project. Use it only when the person asks to try the puppet.

