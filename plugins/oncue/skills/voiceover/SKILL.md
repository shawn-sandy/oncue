---
name: voiceover
description: Record a narrator voiceover for a short.json explainer, a vertical Short or a widescreen landscape 16:9 YouTube video, with word timestamps so slides and animations land on the right word. Asks once which voice to use and saves the answer - Kokoro, a free voice that runs on the person's own computer, ElevenLabs, which is paid, or their own recording. Use when the user wants a voiceover, narration or AI voice for a short, deck, YouTube video or explainer, such as "narrate the storyboard", "use the free voice", "add a voiceover with ElevenLabs" or "change the voice".
compatibility: 'Free voice: a shell, Node.js 22+ with npm, ffmpeg and a one-time download of about 350 MB. Otherwise ElevenLabs creative tools with the documented schemas, or supplied MP3 plus matching words.json. Node.js 22+ and the bundled engine for script/timing checks; Playwright Chromium and ffprobe for voice-timed preview stills.'
argument-hint: '[path to short.json] [voice description]'
---

# Voiceover

Produce two files beside `short.json`: `voiceover.mp3` and `words.json` (every word with start and end seconds). The video skill needs both; the timing is what makes each element appear on its word.

## Before you start

- The beats should be locked (storyboard skill, `../storyboard/SKILL.md`). Changing a `vo` line after recording means recording again; `node dist/cli.js check <folder>/short.json --words <folder>/words.json`, run from the engine copy, confirms which beats differ from the recording.
- **ElevenLabs only.** This route needs the ElevenLabs connector. Discover the available tools and read their schemas before starting; use the `creative_*` flow below only when that tool set and its arguments are supported. If they are not in the session, search the connector registry for ElevenLabs and suggest connecting it; or ask for a supplied MP3 and matching `words.json`, then continue at step 4. An MP3 alone still needs a supported transcription tool; say when none is available. Never invent a tool or silently switch voice providers.
- **ElevenLabs only.** Generation spends the person's ElevenLabs credits. For reference, a 75-second read cost about 1,100 credits a take, and transcribing it about 600.

## Which voice

The person picks the voice. Settle it before any audio is made, and never choose silently.

1. **Look for a saved answer,** in this order, and stop at the first: a voice named in the request; `voice.use` in this video's `short.json`, or for a deck project the `Voice and model:` line of its own `NOTES.md`; the series guide, when the video belongs to a series; the project's newest other video, from its `voice.use` or else the `Voice and model:` line of its `NOTES.md` (an ElevenLabs voice there means `elevenlabs`). With one found, save it as in step 3, say which voice you are using in one line, and do not ask. Projects and series that already use ElevenLabs keep it, with the same voice and model: `voice.use` holds only the provider, so take those from the `Voice and model:` line of this video's `NOTES.md`, the series guide or the project's newest ElevenLabs video, in that order. **One exception:** when the person asks for a free video and the saved voice is ElevenLabs, ask which they want before any audio, and make no ElevenLabs call unless they choose it.
2. **Otherwise ask once,** with the question tool when there is one, in this order and these words. In a session with no shell, leave Kokoro out and say in one line that it cannot run here:

   | Choice | Say |
   | --- | --- |
   | Kokoro (free) | Runs on your computer, with no account. A clear, steady read that cannot follow directions like "excited". The first use downloads about 350 MB. |
   | ElevenLabs (paid) | More expression, many more voices, and it follows directions. Needs an account and costs about 15 cents a minute. |
   | Your own recording | You supply the MP3 and its word timings. |

   When the session can play or attach audio, offer the two samples of the same line first: `samples/kokoro.mp3` and `samples/elevenlabs.mp3` in this skill's folder.
3. **Save the answer** in `short.json` as `"voice": { "use": "kokoro" }`, `"elevenlabs"` or `"recording"`. The OnCue settings pane writes the same field, where the session has that pane. A deck project has no `short.json`: write it on the `Voice and model:` line of its `NOTES.md` instead.

- **No preference, nobody there to answer, or asked not to ask questions:** use Kokoro, because it can never charge anyone, save it as in step 3 so nothing asks again, and say that you did.
- **Changing it later:** the person can ask in words at any time. When a recording exists, say that a new voice means recording and rendering again, and wait for a yes. Never change a saved voice without asking.
- **Kokoro cannot run here** (no shell, the download was refused or failed, or the script exits 3): say so in one line and offer ElevenLabs or their own recording. The script and storyboard stay as they are. Never move to a paid voice by yourself, even when its tools are connected.
- **Kokoro keeps the video free.** Make no paid call for it at any stage: use drawn graphics, the drawn cover, the person's own pictures, and the free [music](../music/SKILL.md) and [sound effects](../foley/SKILL.md). Generated pictures or clips are added only when the person asks for them and accepts the cost.

Then take one route: [Kokoro](#record-with-kokoro), ElevenLabs (steps 1 to 5), or their own recording (steps 4 and 5).

## Record with Kokoro

Free, and no transcription step: the voice reports where each word falls. English only for now. `<voice>` is `<skills>/voiceover/scripts/kokoro.mjs`.

1. **Set up, once per computer.** `node <voice> status` exits 0 when ready and 3 when not installed. When it is not, say it downloads about 350 MB into OnCue's own folder (`~/.oncue/kokoro`, or `ONCUE_VOICE_DIR`) and ask once. On a yes run `node <voice> setup` in the background; it ends with the path of a short sample, `sample.mp3`. Play or send it where the session can. On a no, or when it exits 3, follow "Kokoro cannot run here" above.
2. **Record.** Archive any earlier take first (the update skill, `../update/SKILL.md`, section 5).

   ```bash
   node <voice> speak <folder>/short.json
   ```

   It writes `voiceover.mp3` and `words.json` beside `short.json`, the same two files as the other routes, and refuses to replace an existing take without `--replace`. There is one take: the same script always reads the same way. Direction tags such as `[excited]` are removed, never spoken; delete them from `vo` too before recording, because the narration check compares `vo` with what was said. For a deck project, save each script that `narration <folder> --approved` prints as a text file, with a blank line between slides, and run `speak` once per script with that recording's own file names from `recording-plan.json`: `speak <script.txt> --audio <folder>/voiceover-01.mp3 --words <folder>/words-01.json` for the first, `-02` for the second, and so on.
3. **Fix a word it says wrongly** with a spelling the viewer never sees, then record again with `--replace`: `"voice": { "use": "kokoro", "say": { "Nguyen": "win" } }`. The key is the word as written in `vo`; leave `vo` alone.
4. **Record the cost.** In `NOTES.md`, copy the whole `Voice and model:` line it prints, cost included, and write `Credits spent: 0` when nothing else was bought. The production record reads both.

Continue at step 5.

## 1. Get the script

```bash
node dist/cli.js script <folder>/short.json
```

This prints every beat's `vo`, separated by blank lines. Read it once more for anything a narrator would stumble on: spell out symbols, keep quoted commands short.

For a deck project (deck-to-video skill, `../deck-to-video/SKILL.md`) there is no `short.json`. The script comes from the approved narration instead:

```bash
node dist/cli.js narration <folder> --approved
```

It fails until the person has approved `narration.md`; do not record before it succeeds. It prints one script per recording and the file names to save each as (`voiceover-01.mp3` and `words-01.json`, and so on, also listed in `recording-plan.json`). Generate and transcribe each recording as below, with the same voice, and save one chosen take per recording under those names. Speaker notes are read as written: do not edit them for the narrator. Step 5 does not apply; the deck skill checks timing when it assembles.

## 2. Pick a voice and generate

1. `creative_create_flow` first, and pass its `flow_id` to every call below so the speech, the reference audio and the transcripts share one flow.
2. When "Which voice" found a saved ElevenLabs voice and model, use them in step 3 and skip this list, unless the person asked for a new voice. Otherwise, `creative_list_voices` with the person's description, or, without one, filters like `use_cases: ["social_media", "informative_educational"]` and `descriptives: ["upbeat", "confident"]`. Pick a clear voice whose description fits a product explainer; never invent a voice id. Say which you picked. When `story.md` sits beside `short.json`, read its tone file's "In the voiceover" notes (the file named for that tone in `../story/references/tones/`) and pick the voice and pace to match. What the person asks for wins where they said it: a described voice replaces the tone's voice, and the tone's pace still applies unless they named a pace too.
3. `creative_generate_speech` once, with the **whole script as one prompt** (blank lines between beats) and `model_id: "eleven_v4"`, or the saved model. One continuous read keeps the voice and pace consistent across beats. Leave `generations_count` at its default of two takes, except in a [director](../director/SKILL.md) run, which sets it to one: the director cannot listen to compare takes, and the person can ask for another afterwards. Never call it again to retry; that charges again.
4. Poll `creative_get_flow_run_status` until `all_completed`. Each generation has `duration_secs` and a `content_url`.

## 3. Transcribe each take

For each take: `creative_attach_reference_file` with the take's `content_url` and the `flow_id`, then `creative_transcribe_audio` with `model_id: "eleven_scribe_v1"` and `connect_from: [<that node_id>]`. Poll until done. Each transcript has `words` and a `words_download_url`.

Skip a take the person has already rejected; each transcription costs credits.

## 4. Save the files

For supplied audio and matching word timestamps, copy those attachments beside `short.json` and skip generation, transcription and URL downloads. Otherwise download into the project folder with the bundled script. It uses Node's own certificate list, so it works where `curl` is not allowed. Never fall back to `python3` and `urllib`: a python.org install has no certificates and fails with `CERTIFICATE_VERIFY_FAILED`.

```bash
node <skills>/voiceover/scripts/download.mjs "<content_url of the chosen take>" <folder>/voiceover.mp3
node <skills>/voiceover/scripts/download.mjs "<words_download_url of that take's transcript>" <folder>/words.json
```

Signed URLs expire after about two hours. If the download is refused by the sandbox network (`storage.googleapis.com` blocked), say so and follow the current host's recovery instructions in the setup skill (`../setup/SKILL.md`), or ask the person to attach the MP3 and matching word timestamps. Do not try a different tool to bypass a refused download. When only the MP3 arrives and the required connector tools are available, attach it to the flow (`creative_attach_reference_file` for an attached file or link, `creative_upload_flow_reference` with `modality: "audio"` for a local file, then wire the returned node with `connect_from`) and transcribe it as in step 3; when the transcript text is in the tool result but the file can't be downloaded, write `words.json` yourself as `{ "words": [ { "text", "start", "end" } ] }` from the result.

Keep both takes when the person hasn't chosen; name them `voiceover-take1.mp3` and `words-take1.json`, and so on.

**Record the voice.** After an ElevenLabs recording, fill in `NOTES.md` beside the audio, with the name, id and model you used: `Voice and model: ElevenLabs "<voice name>" (voice_id <voice_id>), <model_id>`. Do this for every video, a reused voice included. `voice.use` saves only the provider, so without this line the project's next video can get a different narrator.

## 5. Check the timing

```bash
node dist/cli.js stills <folder>/short.json --words <folder>/words.json --audio <folder>/voiceover.mp3
```

If the engine, browser or ffprobe is unavailable, save the supplied/generated files, report timing checks as unverified and stop before claiming a final timed render. A line that can't be found stops with an error naming it: the narrator probably changed its first word, so fix that line's `vo` to match what was said. A cue word that isn't heard gives a warning and the element is spaced evenly; change the cue to a word that was said. Look at the stills before rendering the full video, and show them to the person: this run rewrites `build/stills/index.html`, so open that page again by step 2 of the [preview](../preview/SKILL.md) skill, republishing to the same URL when it was published. Skip its step 1: rendering again could time the page from a different take than this one.
