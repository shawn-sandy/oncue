---
status: approved
created: 2026-12-23
repo: shawn-sandy/oncue
artifact: f9434c27-d254-4c45-b71e-a2f84840984e
---

# Implementation brief: free explainers in OnCue, no ElevenLabs needed

**View:** [published page](https://claude.ai/artifact/XnF4nahiWsvVmUkmCRLD4R)

**Goal:** Someone with no ElevenLabs account can make a complete OnCue explainer for $0, with the same scenes, word-by-word timing, review page and slide deck as the paid version. Only the voice is different.

**What was tested (2026-12-23):** OnCue's own nine-beat sample was voiced with Kokoro, a free voice that runs on the computer, and rendered by OnCue's engine. It gave a 75-second video for $0. All 193 words matched the script, and the 18 sentence starts checked were within 0.09 seconds of the sound. The voice took under a minute to make and the video under two. HyperFrames is not needed for this, because OnCue's renderer is already free.

**Scope:**

- A free voice in the `voiceover` skill that writes the same two files as today, `voiceover.mp3` and `words.json`, so nothing after it changes.
- A choice when ElevenLabs is not connected: use the free voice now, connect ElevenLabs, or supply a recording. The answer is saved for the project.
- One-step setup for the free voice: say the download size, ask once, install it in OnCue's own folder and play a short sample.
- The rest of a free video: OnCue's drawn graphics or the person's own pictures, plus the free music and sound effects OnCue already has. `director` and `explainer-video` follow the free route from start to finish.
- A "Make it free" page in the docs that shows the same short clip with both voices, and what each version includes.

**Constraints:**

- ElevenLabs stays the default whenever it is connected, and its steps do not change. OnCue never switches voice without asking.
- What a free video does not have: ElevenLabs' voices, and AI-made pictures or clips.
- The tested voice needs Python and a download of about 355 MB. Try a version that runs on Node.js alone, and a smaller voice file, before settling. If Python has to stay, setup says so.
- Word timings came from inside the voice model, through a small change to the model file. Use the published version of the model that already reports timings if it works as well.
- The voice's pronunciation tool may carry a different licence from OnCue's. Check it, and download it rather than ship it inside the plugin.
- English first. Other languages are a follow-up.
- The older plan for using your own recording (issue 10) stays separate. This brief shares its "which voice?" question.

**Developer handoff:**

Before starting:

- [ ] Listen to `oncue-free-voice-test.mp4` and say whether the voice is good enough to carry OnCue's name.

Before merging:

- [ ] Make one free explainer on your Mac with ElevenLabs disconnected, and say where you got stuck.

**Acceptance criteria:**

- [ ] With ElevenLabs disconnected, one request leads to a finished explainer, with no paid call and $0 in the record.
- [ ] `check` finds every word of the sample script in the free voice's timings, and at least 9 of 10 sentence starts are within 0.1 seconds of the sound.
- [ ] Numbers, names and "OnCue" are said correctly in a test script, or can be fixed with a spelling the viewer never sees.
- [ ] If the download is refused or fails, OnCue says so in one line, keeps the script and storyboard, and offers the other two choices.
- [ ] With ElevenLabs connected, the voiceover steps and results are the same as before.
- [ ] `npm run validate` and the engine tests pass, including a free-voice timing file, and the deck and stills are made from it.

**Delivery:** A branch and pull request in the OnCue repo, with the free sample video beside the paid one. You decide the merge.

**Approval:** Approved by Shawn on 2026-12-23.
