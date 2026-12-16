# YouTube Studio landmarks

What to look for at each step of an upload, by visible label and role. Read the page's accessibility tree (a snapshot or page read) before every action and find the control by its label; the labels below are the English ones. Studio changes without notice: a missing landmark means stop and report, not try a selector.

Checked against YouTube Studio on 2026-12-15 with one upload of a vertical Short, through to Unlisted with subtitles. The thumbnail row was not exercised.

| Step | Where | Landmark | Action |
| --- | --- | --- | --- |
| Signed in | `https://studio.youtube.com` | Page title "Channel dashboard - YouTube Studio"; URL stays on `studio.youtube.com/channel/...` | None. A URL on `accounts.google.com` means signed out |
| Channel | Top bar, button `Account` | Menu whose first row is the current channel (name, `@handle`); `Switch account` opens `Accounts`: the Google account email, then each channel with name and `@handle`, a check on the current one, plus `Add account`. Read-only checked 2026-12-16 | Read; Escape to close. Choose another channel only to switch |
| Start | Top bar | Button `Create`, then menu item `Upload videos` | Click both |
| Attach | Dialog "Upload videos" | Button `Select files`; the real target is the dialog's `input[type="file"]` | Attach `short.mp4` to the file input. Never click `Select files` |
| Right file | Right side of the Details step | `Filename` followed by the attached file's name | Compare with the video. A different name means stop |
| Details | Dialog titled with the file name, step `Details` | Text box `Add a title that describes your video (type @ to mention a channel)` (holds the file name), text box `Tell viewers about your video (type @ to mention a channel)` | Clear and fill the title; fill the description |
| Video link | Right side of the dialog | `Video link` followed by `https://youtu.be/<id>`, or `https://youtube.com/shorts/<id>` for a Short | Read it |
| Thumbnail | Details, under "Thumbnail" | Button `Upload file` and its `input[type="file"]` | Attach the cover image. Needs a phone-verified channel; absent otherwise |
| Audience | Details, under "Audience" | Radio `No, it's not made for kids`; the channel's default may already select it | Select, then read back which is checked |
| Next | Dialog footer | Button `Next`; the footer also shows upload and processing progress | Click to move a step |
| Subtitles | Step `Video elements` | Heading `Subtitles` ("Reach a broader audience by adding subtitles to your video") with its own button `Add`; other rows have an `Add` too | Click the `Add` of the Subtitles row |
| Subtitle file | Subtitle editor, titled with the video language | `Upload file` (beside `Auto-sync` and `Type manually`), then a choice `With timing` or `Without timing`, a button `Continue` and an `input[type="file"]` | Click `Upload file`, select `With timing`, attach `captions.srt` to the file input. Do not click `Continue`: it opens a system file picker |
| Subtitles loaded | Subtitle editor | The cues listed with their times; button `Done` enabled | Check the first cues, then `Done`. The row then reads "English ... by you" with `Edit` |
| Checks | Step `Checks` | "No issues found" under Copyright | Wait for it |
| Visibility | Step `Visibility` | Radios `Private`, `Unlisted`, `Public` under `Save or publish`; none is selected at first. The same words appear in live-stream help text, so pick the radio, not the text | Select `Unlisted`, then read back that it alone is checked |
| Save | Dialog footer | Button `Save` | Click |
| Saved | Dialog "Video published" (Studio's wording for Unlisted too) with `Video link` | Read the link and drop any `?feature=share`; then `Close` |

## After the upload

| Page | URL | Shows |
| --- | --- | --- |
| Video details | `https://studio.youtube.com/video/<id>/edit` | Title, description, and `Visibility` followed by `Unlisted` at the right |
| Subtitles | `https://studio.youtube.com/video/<id>/translations` | One row per language; the uploaded track is the `(video language)` row and shows `Published`. An `(automatic captions)` row is YouTube's own |

`<id>` is the last part of the watch link.

Subtitles added here when the upload dialog's `Add` was disabled: on the Subtitles page, choose the video language if asked, then `Add` under Subtitles, `Upload file`, `With timing`, attach, and `Publish`.

## When it does not look like this

- A dialog about verifying identity, a channel-creation prompt, or a terms notice: stop and tell the person; these are theirs to answer.
- "Daily upload limit reached": stop; nothing was uploaded.
- "Processing abandoned" or an upload error: stop; say whether a draft was left in Content.
