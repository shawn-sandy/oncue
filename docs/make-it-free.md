# Make it free

You can make a complete OnCue explainer for $0, with no account. The scenes, the word-by-word timing, the review page and the slide deck are the same as in a paid video. Only the voice is different, and you choose it.

## Hear both voices

The same two beats, with the same script and scenes. Select a picture to open its clip.

| Kokoro, free | ElevenLabs, paid |
| --- | --- |
| [![First frame of the clip with the free Kokoro voice: Explainer videos, no editor needed](make-it-free/poster.jpg)](make-it-free/kokoro.mp4) | [![First frame of the clip with the paid ElevenLabs voice: Explainer videos, no editor needed](make-it-free/poster.jpg)](make-it-free/elevenlabs.mp4) |
| [Play the free clip](make-it-free/kokoro.mp4) | [Play the paid clip](make-it-free/elevenlabs.mp4) |

## What each version includes

| | Free | With ElevenLabs |
| --- | --- | --- |
| Cost | $0 | About 15 cents a minute of voice |
| Account | None | An ElevenLabs account, connected |
| Voice | Kokoro: one clear, steady voice, in English | Many voices, with more expression |
| Directions such as `[excited]` | Removed, never spoken | Followed |
| Takes | One: the same script always reads the same way | Two, and you pick one |
| Where it runs | On your computer | On ElevenLabs' servers |
| First use | Downloads about 350 MB, once | Sign in |
| Each element on its spoken word | Yes | Yes |
| Drawn scenes, or your own pictures | Yes | Yes |
| Music from Openverse and sound effects | Yes | Yes |
| Editable slide deck | Yes | Yes |
| AI-made pictures and clips | No | Only when you ask, at extra cost |

## Make one

Ask for a video in your own words:

```text
Make a free 45-second explainer about our CLI. Use the README for facts.
```

If you do not say which voice you want, OnCue asks once, before it makes any audio, and remembers the answer for the project. If you have no preference it uses Kokoro, because Kokoro can never charge you.

You need Node.js 22 or newer with npm, ffmpeg, and the browser OnCue renders with. "Set up OnCue" checks all of them. You do not need Python for the voice; the optional sound effects do use it.

## Change the voice

- **In words,** at any time: "use the free voice" or "use ElevenLabs for this one".
- **In Claude Code,** open `/oncue-settings` and pick from the Voice section. Picking there records nothing and charges nothing.

If the video already has a recording, a new voice means recording and rendering it again. OnCue asks first.

## Fix a word the free voice says wrongly

Ask for it: "say Nguyen as win". OnCue saves a spelling that only the voice reads, so your viewers still see the right one:

```json
"voice": { "use": "kokoro", "say": { "Nguyen": "win" } }
```

## When the free voice cannot run

It needs a computer to run on, so it does not work in a chat with no shell, or where the download is blocked. OnCue tells you, keeps your script and storyboard, and offers ElevenLabs or [your own recording](../README.md#your-own-recording). It never moves to a paid voice by itself.

## Licences

The voice model is [Kokoro-82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped), under Apache-2.0. The pronunciation package it uses, [phonemizer](https://www.npmjs.com/package/phonemizer), contains eSpeak NG, which has its own licence. OnCue downloads both to your computer and ships neither.
