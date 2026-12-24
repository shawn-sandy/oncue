---
status: done
created: 2026-12-23
repo: shawn-sandy/oncue
artifact: f9434c27-d254-4c45-b71e-a2f84840984e
published: 04d335383758
---

# Implementation brief: free explainers in OnCue, with a choice of voice

**View:** [published page](https://claude.ai/artifact/XnF4nahiWsvVmUkmCRLD4R)

**Goal:** Anyone can make a complete OnCue explainer for $0, with no account. When it is time for the audio, OnCue asks which voice to use: Kokoro, a free voice that runs on the person's own computer, or ElevenLabs, which is paid. Scenes, word-by-word timing, the review page and the slide deck work the same with both.

**What was tested (2026-12-23):** OnCue's own nine-beat sample was voiced with Kokoro, a free voice that runs on the computer, and rendered by OnCue's engine. It gave a 75-second video for $0. All 193 words matched the script, and the 18 sentence starts checked were within 0.09 seconds of the sound. The voice took under a minute to make and the video under two. HyperFrames is not needed for this, because OnCue's renderer is already free.

**Scope:**

- A free voice in the `voiceover` skill that writes the same two files as today, `voiceover.mp3` and `words.json`, so nothing after it changes.
- A voice question in the interview, asked before any audio is made, with a one-line description and, where it can be played, a short sample of each voice. The answer is saved for the project and can be changed by asking, or in a voice setting in the `/oncue-settings` pane, beside format, brand and theme. The choices:
  - Kokoro, free, listed first: "Runs on your computer, with no account. A clear, steady read that cannot follow directions like 'excited'. The first use downloads about 355 MB."
  - ElevenLabs, paid: "More expression, many more voices, and it follows directions. Needs an account and costs about 15 cents a minute."
  - Your own recording, as today.
- One-step setup for the free voice: say the download size, ask once, install it in OnCue's own folder and play a short sample.
- The rest of a free video: OnCue's drawn graphics or the person's own pictures, plus the free music and sound effects OnCue already has. `director` and `explainer-video` follow the free route from start to finish.
- A "Make it free" page in the docs that shows the same short clip with both voices, and what each version includes.

**Constraints:**

- Decided by Shawn on 2026-12-23, after hearing both: the voices sound different, so the person picks one in the interview and neither is chosen silently. ElevenLabs' own steps do not change.
- Kokoro is used without an answer only when the person says they do not mind, or nobody is there to answer, because it can never charge anyone. OnCue then says which voice it used.
- Once a request names a voice, or the project or series has one saved, the question is skipped. Another voice can join the list later without changing the question.
- Assumed: projects and series that already have an ElevenLabs voice keep it, so a series does not change narrator halfway. OnCue never switches a saved voice without asking.
- The settings pane only opens in Claude Code, so asking in words must work everywhere. Choosing a voice in the pane never records or charges anything. If the video already has a recording, the pane says that a new voice means recording and rendering again.
- Kokoro runs on the computer, so it needs somewhere to run. Where it cannot, such as a chat session with no shell, OnCue says so and offers ElevenLabs or a recording.
- What Kokoro does not do, as tested: delivery directions such as `[excited]`, which some OnCue scripts use. They must be removed before Kokoro reads the script, never spoken.
- A free video also has no AI-made pictures or clips.
- The tested voice needs Python and a download of about 355 MB. Try a version that runs on Node.js alone, and a smaller voice file, before settling. If Python has to stay, setup says so.
- Word timings came from inside the voice model, through a small change to the model file. Use the published version of the model that already reports timings if it works as well.
- The voice's pronunciation tool may carry a different licence from OnCue's. Check it, and download it rather than ship it inside the plugin.
- English first. Other languages are a follow-up.
- The older plan for using your own recording (issue 10) stays separate. This brief shares its "which voice?" question.

**Developer handoff:**

Before starting:

- [x] Listen to `oncue-free-voice-test.mp4` and say whether the voice is good enough to carry OnCue's name.

Before merging:

- [x] Make one free explainer on your Mac with ElevenLabs disconnected, and say where you got stuck. Confirmed by Shawn on 2026-12-24: a 23-second explainer for $0. That run used the installed OnCue 2.65.0 instructions with this branch's voice script, and ElevenLabs was connected, so it does not prove the first or fifth criterion below.

**Acceptance criteria:**

- [x] A new project with no saved voice asks the voice question once, before any audio is made, with both descriptions. Where Kokoro can run and its download works, choosing it, or giving no preference, leads to a finished explainer with no paid call and $0 in the record, even when ElevenLabs is connected. Anywhere else, OnCue says so and offers ElevenLabs or a recording, and never switches to a paid voice by itself. Checked 2026-12-24 on Shawn's Mac with the installed 2.66.0: a new project asked once, before any audio, and choosing Kokoro gave a finished 24-second explainer for $0 with ElevenLabs connected. Shawn watched it and approved it. Not run live: giving no preference, and a computer that cannot run Kokoro.
- [x] `check` finds every word of the sample script in the free voice's timings, and at least 9 of 10 sentence starts are within 0.1 seconds of the sound.
- [x] Numbers, names and "OnCue" are said correctly in a test script, or can be fixed with a spelling the viewer never sees.
- [x] If the download is refused or fails, OnCue says so in one line, keeps the script and storyboard, and offers ElevenLabs or a recording.
- [x] Choosing ElevenLabs in the interview, in words or in the settings pane saves the same choice. With it chosen, or already saved for a project or series, the question is not asked again and the voiceover steps and results are the same as before. Checked 2026-12-24 with 2.66.0: all three ways saved the same field, a second video did not ask again, and both recordings had matching word timings, for about 255 credits. The second kept the same narrator only because the voice was noted by hand in `NOTES.md`; 2.66.1 makes that a step.
- [x] `npm run validate` and the engine tests pass, including a free-voice timing file, and the deck and stills are made from it.

**Delivery:** A branch and pull request in the OnCue repo, with the free sample video beside the paid one. You decide the merge.

**Approval:** Approved by Shawn on 2026-12-23, with the voice question in the interview and the voice setting added the same day.
