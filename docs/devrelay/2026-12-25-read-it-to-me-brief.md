---
status: approved
issue: https://github.com/shawn-sandy/oncue/issues/167
created: 2026-12-25
updated: 2026-12-25
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
artifact: 10502e71-c867-4aeb-9049-306e23c3f8b6
published: fe7d4a82bac3
---

# Implementation brief: "Read it to me" on the review page

**View:** [artifact page](https://claude.ai/artifact/31qXQReKhGGauczBCUZVhf)

**Issue:** [#167](https://github.com/shawn-sandy/oncue/issues/167)

**Goal:** Hear a video's script on the beat review page before any voice is recorded, so weak lines are fixed while a change is still free. Today the page shows the words but makes no sound.

**Scope:**

- **Read it to me:** a button at the top reads every beat in order. Each beat also has its own play button. The beat being read is marked and scrolled into view, and Stop ends it.
- **Notes on a line:** each beat has a "Change this line" box for a short note, such as "too long".
- **Send my notes:** one button hands the notes to the Claude conversation open beside the page. When none can be reached, the button copies the notes to paste instead.
- **Rewrites in the chat:** for each note, Claude offers three rewrites as text. After the person picks, it updates `short.json`, checks it, and refreshes the same page to hear again.
- **Skill, docs and release notes:** the preview skill says how to publish the page with sound and what to do with the notes. Version bump and changelog entry.

**Constraints:**

- The voice is Claude's own page voice. It works only when the page is opened in Claude, so on a local copy or another host the read buttons stay hidden and the page works as it does today.
- A short written note on the page says this is a stand-in voice, not the narrator. It is never read aloud. The voice tests the words, not the performance.
- It makes no paid call and records nothing. Kokoro, ElevenLabs and `words.json` are unchanged.
- Direction tags such as `[excited]` are not spoken.
- A note is a request, not a yes. Nothing in `short.json` changes until the person picks a rewrite in the chat. If the video already has a recording, Claude first says that the change means recording again.
- One send holds up to 4 KB. The page says so when notes are too long and keeps them. Notes also survive a reload in the same browser tab where the browser allows it.
- Teammates' comments on the page keep working as they do now.
- Buttons work by keyboard, the current beat is not marked by color alone, and scrolling respects reduced motion.
- The reading and notes parts are built once, as a shared piece of OnCue's page template, so a story page or a project page can use them later. Only the review page turns them on now.
- Host and tool names stay out of the skill files where OnCue's validator refuses them.
- Not included: highlighting single words, choosing a voice, hearing the rewrites before picking one, the storyboard editor, a separate app, and a page that lists and reads every story and script in a project, which is a follow-up with its own brief.

**Developer handoff:**

Before merging:

- [ ] Open a real review page in Claude on your computer and your phone, press Read it to me, and say whether it sounds right.

**Acceptance criteria:**

- [ ] With no voice available, the page shows the same beats, frames, lines and cue words as today, and no read buttons. Other pages built from the template do not change. Proven by a new test in `scripts/test/private-pages.test.mjs`.
- [ ] With a stand-in voice in Chromium, Read it to me speaks every line once, in order and without direction tags or the stand-in voice note, marks the right beat, and Stop ends it.
- [ ] In the same browser run, Send my notes hands over each noted beat's number, line and note. When Claude cannot be reached, it copies the same text instead.
- [ ] Notes over the limit are not sent, and the page says why and keeps them. Proven in the same browser run.
- [ ] Given a sample note, Claude following the updated preview skill offers three rewrites and leaves `short.json` unchanged until a pick. Proven by running it on a copy of a real script and comparing the file before and after.
- [ ] `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass.

**Verification:** Build the review page for a copy of the "Saved on stop" script and open it in Chromium with the stand-in voice. Read it through, note one line, send it, pick a rewrite in the chat, and refresh the page. The new line is on the page and is the one spoken, and no other line changed.

**Delivery:** One pull request in OnCue with the test evidence. Ask before merging.

**Approval:** Approved on 2026-12-25.
