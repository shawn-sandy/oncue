---
status: approved
issue: https://github.com/shawn-sandy/oncue/issues/165
artifact: d29c6ba5-6030-43d7-afb7-f8d672703bff
published: d9437f5e5ec8
created: 2026-12-25
updated: 2026-12-25
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
---

# Implementation brief: OnCue settings skill

**View:** [published page](https://claude.ai/artifact/T1R3LQtk2rgp2k8SRYd1HG)

**Issue:** [#165](https://github.com/shawn-sandy/oncue/issues/165)

**Goal:** Every OnCue project has its own default settings, set when it is created and changed later on a private page with one save button. New videos in the project use them, and no mod is needed.

**Scope:**

- **New project:** the `new-project` skill offers the defaults or a short interview, then writes `oncue.json` in the project's folder. An existing file is never overwritten.
- **Existing project:** a new `settings` skill opens the page for the project the person names or points to, and asks which one if it isn't clear. A project without the file gets one on the first save.
- **Saving:** a **Save to my folder** button asks Claude to write the file. Claude shows each old and new value and writes after a yes. Saying "save my OnCue settings" does the same.
- **Using them:** the storyboard, voiceover and director skills read the project's `oncue.json` when a new video starts.
- **Settings:** frame, look, voice source (free, paid or your own recording), narrator voice, voice model, credit limit for each video, and brand name, logo, fonts and colors.

**Constraints:**

- Order: chat, the video's `short.json`, a series guide, then the project's `oncue.json`. After that, each setting falls back as it does today: the look and brand to OnCue's look search (an earlier video first, then design files), the voice to the project's newest other video and then a question, and the rest to the built-in defaults. Existing videos never change.
- Look, brand, voice and credit limit start as "not set" and stay out of the file until someone chooses them. Otherwise saving the defaults would hide the project's own design system, or give the free voice a paid limit. With no limit set, the director keeps its own: 0 with the free voice, otherwise 2,000.
- Not included: defaults shared by all projects, editing an existing video's settings, or changing the current settings mod.
- A page can't write to a computer, so Claude must run where the folder is. Until then the choices wait on the page. If the button can't reach Claude, the page hides it and says what to type. Hosts without artifact pages ask for the settings in chat.
- There is one page, showing one project at a time. Opening another project asks first when choices are waiting. The page is private, and no passwords or API keys go in it or the file.
- Working sample to follow: [Artifact Notes](https://claude.ai/artifact/NhQmRbA3ohUKTUwvosAqsu), a private page that saves entries to its own database, which Claude can read. It does not write to a folder.
- The page is styled with the [OnCue design system](https://claude.ai/artifact/HZkvaPFwEVEbpuv6udpWiT): its light and dark colors, Georgia, DM Sans and DM Mono type, and its Button, Card and Field components. The styles and fonts ship with the plugin, because that artifact is private.
- The skill is made with DevRelay's create-setup, which first needs the button, a way to give the page a plugin's own look, the `compatibility` line OnCue requires, and trigger phrases that don't clash with `/oncue:setup`.
- The skills check colors and fonts, because the form accepts any text there.

**Developer handoff:**

Before merging:

- [ ] In the real Claude app, on the computer with the folder, press the button and confirm the file changes.
- [ ] Change a setting from a phone, then have Claude save it on that computer.

**Acceptance criteria:**

- [ ] A new project gets an `oncue.json` with the defaults or the interview's answers, proven by creating one each way.
- [ ] Saving changes only the edited settings in the chosen project's file, proven by comparing two projects' files before and after.
- [ ] An unknown frame or a negative credit limit is refused by name and the file stays untouched, proven by a run with bad answers.
- [ ] With no `oncue.json`, the repository's existing evals still pass.
- [ ] `npm run validate` passes with the new skill included, and with a test that the page's colors and fonts match the OnCue design system.
- [ ] Start to finish: create a project, change the look, the voice and the credit limit on the page, and save. In a new video the storyboard uses the look, the voiceover the voice and the director the limit, unless chat says otherwise.

**Delivery:** One pull request in devrelay-agent for the setup skill changes, with a test that the button is hidden when Claude can't be reached. Then one in OnCue, with docs, a version bump, and the December 22 settings brief marked as replaced. Ask before merging either.

**Approval:** Approved on 2026-12-25, with an issue in `shawn-sandy/oncue`.
