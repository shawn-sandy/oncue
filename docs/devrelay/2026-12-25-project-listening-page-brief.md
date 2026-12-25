---
status: approved
issue: https://github.com/shawn-sandy/oncue/issues/168
created: 2026-12-25
updated: 2026-12-25
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
artifact: 75f8d9f6-e31a-4537-a7a0-5e40255cff48
published: ff028d5b208a
---

# Implementation brief: A page that reads a project's stories

**View:** [artifact page](https://claude.ai/artifact/FZvj5jZqaA9TrTK3ZYjQcX)

**Issue:** [#168](https://github.com/shawn-sandy/oncue/issues/168)

**Prototype:** [Serve513 listening page](https://claude.ai/artifact/5oudQx1ggqiCWf3NScJD98), a private mock-up with real stories. It shows the intent and is not the build.

**Goal:** Open one private page for a video project and listen to its stories and scripts, one at a time or all in a row. Today each video has its own pages, so there is no quick way to hear how a whole project sounds together.

**Scope:**

- **Project page:** "Open the listening page for Serve513" builds one page for that project. It lists every video by number, with its title, its story, its script and whether the story is approved.
- **Listening:** play one story or script, or Play all from any point, with Pause and Stop. A switch picks stories or scripts for Play all, and stories are the default.
- **Notes:** add a note to any paragraph or script line and send them to Claude, as on the review page. Claude shows a suggested change for each and edits the right video's file only after a yes.
- **Keeping it current:** once a project has a listening page, OnCue updates it by itself each time it saves a story or a script there. The page shows its last update and has a Check for updates button, which asks Claude in the chat to read the folder again. Saying "update the listening page" does the same.
- **Skill, docs and release notes:** a new OnCue skill, `listen`, with a version bump and a changelog entry.

**Constraints:**

- Depends on the "Read it to me" brief ([#167](https://github.com/shawn-sandy/oncue/issues/167)) being built first. It reuses that shared reading and notes piece and adds no second copy.
- The page cannot read the project folder. OnCue builds it from the files, so a file changed outside OnCue shows only after Check for updates or the next save.
- The first page is made only when someone asks for it. An automatic update never makes a second page, and if it fails, the story or script is still saved and OnCue says the page is out of date. When Claude cannot be reached, the button says what to type.
- One private page per project, kept at the same address. The address is recorded in the project's README so later sessions find it. Sharing the page is left to the person.
- It finds videos by their `story.md` and `short.json` files, so it works with OnCue's own folder layout and the older one in media-projects.
- A video with only a story or only a script shows what it has. A file that cannot be read is listed with the reason, and the rest still work.
- For a story, only the Story section is read aloud, not the facts, prompts or notes around it. For a script, only the voiceover lines are read. Direction tags are not spoken.
- Changing an approved story follows the story skill's rules, so it needs approval again. A script that has a recording gets the same warning as on the review page.
- The voice works only when the page is opened in Claude. Elsewhere the page is a readable list with no play buttons.
- Nothing is recorded and no paid call is made.
- Not included: playing finished videos or recorded voiceovers, the pictures for each beat, listening across several projects, and keeping your place between visits.

**Developer handoff:**

Before merging:

- [ ] Open the Serve513 page in Claude, press Play all, and say whether a few stories in a row are comfortable to listen to.

**Acceptance criteria:**

- [ ] Built from copies of the OnCue and Serve513 projects, the page lists every video that has a story or a script, in number order, with the right approval status. Proven by a test that uses both folder layouts.
- [ ] A project with one unreadable file and one empty video folder still builds, names the unreadable file, and leaves the empty folder out. Proven by a test.
- [ ] In Chromium with a stand-in voice, Play all reads the stories in order from the chosen one, speaks only the Story section, and Pause and Stop work.
- [ ] Given sample notes on two videos, Claude following the skill suggests both changes, edits neither file before a yes, and then edits only the right one. Proven by comparing the files before and after.
- [ ] Saving a new story and changing a script through OnCue each update the page at its recorded address with no extra request, and a project without a page gets none. Proven by running both on a copy of a project.
- [ ] `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass.

**Verification:** On a copy of the Serve513 project, ask for the listening page and open it in Chromium with the stand-in voice. Play all from the second story, note one paragraph, send it, say yes to the change, and refresh. The new paragraph is on the same page and is the one spoken, and no other story changed.

**Delivery:** One pull request in OnCue, opened after "Read it to me" is merged. Ask before merging.

**Approval:** Approved on 2026-12-25.
