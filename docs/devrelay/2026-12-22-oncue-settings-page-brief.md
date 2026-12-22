---
status: approved
created: 2026-12-22
---

# Implementation brief: OnCue settings page

**Goal:** Set your OnCue defaults once, on a page, and have new videos use them. Applying them, from the page, the desktop band or chat, writes a file OnCue reads.

**Scope:**

- `oncue.json` in the workspace holds your defaults: frame format, theme look, narrator voice and voice model, and the credit limit per video (2,000 if unset). Each project can have its own `projects/<project>/oncue.json`, overriding any default and adding its brand: name, logo, fonts and colors.
- A private settings page (artifact) in the OnCue brand, with a Defaults tab and a tab per project, that saves your choices in its own database, with an optional button to install it as an app in the Claude desktop app. After saving, its Apply button, which works on a phone too, sends the request to Claude; where it cannot send, the page says to type "apply my settings".
- In chat, "edit my settings" opens that page filled from `oncue.json`; "apply my settings" shows what will change and writes the file.
- On the desktop, a thin OnCue-branded band above the prompt input (a mod). It appears when the page has saved changes not yet applied, and its Save button writes the files, with nothing to type.
- The storyboard, voiceover and director skills read `oncue.json` when a new video starts.

**Constraints:**

- Order of precedence: chat, then the video's `short.json`, then a series guide, then the project, then the workspace.
- Existing videos never change. The current settings pane stays as it is.
- Only you can save on the artifact page. No keys or passwords go in a page or the file.
- The artifact and its app ask for no access to your files. The band only reads those saved settings and writes settings files, after you click Save.
- Every route uses the same checking rules, and writes need Claude or the band running where your workspace is. If the files cannot be reached, you are told, and the change stays saved as not applied. JavaScript is type-safe.
- Not included: creating or renaming projects from the page, or uploading logo files.

**Acceptance criteria:**

- [ ] "Edit my settings" opens the artifact with a tab for each project folder, filled from the files (or the defaults); its install button works where installing is supported, and the page works without it. After a save, its Apply button sends the request, or the page says what to type.
- [ ] A change applied from the page, chat or the band appears in that tab's file only, and nothing else changes.
- [ ] A bad value (unknown format, negative limit) is refused by name on any route, and the file is left untouched. If the files cannot be reached, you are told so, and the page shows the change as not applied until it is written.
- [ ] A new video in a project gets that project's settings over the defaults, and a choice made in chat overrides both.
- [ ] With no `oncue.json`, OnCue behaves as it does today.
- [ ] `npm run validate` passes, with tests for checking, writing and the band's Save.

**Delivery:** A branch and pull request in the OnCue repo, with test results and screenshots of the page on a phone and the band on desktop. You decide the merge.

**Follow-up (not in this brief):** A small website where a user signs in, deploys their videos and changes their settings. It is a bigger piece of work and gets its own plan.

**Notes (follow-up, as of 2026-12-22):**

- Nothing is built. You are building this yourself.
- This brief is in pull request #156, along with the draft clip brief, so merging brings in both.
- The pull request description could not be edited from the session. Add: "Also includes a DRAFT, not approved, brief for generated video clips in clip beats."
- Untried: sending from the page to Claude, the band's Save, and brand colors or fonts in a mod.
- Parked: showing the settings page inside the mod.

**Approval:** Approved by Shawn, 2026-12-22.
