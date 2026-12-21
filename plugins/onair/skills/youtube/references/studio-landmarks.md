# YouTube Studio landmarks

What to look for at each step of an upload, by visible label and role. Read the page's accessibility tree (a snapshot or page read) before every action and find the control by its label; the labels below are the English ones. Studio changes without notice: a missing landmark means stop and report, not try a selector.

Checked against YouTube Studio on 2026-12-15 with one upload of a vertical Short, through to Unlisted with subtitles. A row with its own date was checked on that date. On 2026-12-21 a second upload of a vertical Short exercised the Thumbnail, Tags, Initial check, Notices and subtitle-publishing rows.

| Step | Where | Landmark | Action |
| --- | --- | --- | --- |
| Signed in | `https://studio.youtube.com` | Page title "Channel dashboard - YouTube Studio"; URL stays on `studio.youtube.com/channel/...` | None. A URL on `accounts.google.com` means signed out |
| Channel | Top bar, button `Account` | Menu whose first row is the current channel (name, `@handle`); `Switch account` opens `Accounts`: the Google account email, then each channel with name and `@handle`, a check on the current one, plus `Add account`. Read-only checked 2026-12-16 | Read; Escape to close. Choose another channel only to switch |
| Start | Top bar | Button `Create`, then menu item `Upload videos` | Click both |
| Attach | Dialog "Upload videos" | Button `Select files`; the real target is the dialog's `input[type="file"]` | Attach `short.mp4` to the file input. Never click `Select files` |
| Right file | Right side of the Details step | `Filename` followed by the attached file's name | Compare with the video. A different name means stop |
| Details | Dialog titled with the file name, step `Details` | Text box `Add a title that describes your video (type @ to mention a channel)` (holds the file name), text box `Tell viewers about your video (type @ to mention a channel)` | Clear and fill the title; fill the description |
| Tags | Details, foot of the page | Button `Show more`, then the `Tags` section with a text box `Tags` (placeholder `Add tag`), the hint "Enter a comma after each tag" and a count `N/500`. The count includes commas and two quote marks per multi-word tag. Checked 2026-12-21 | Expand, type the comma-separated tags line, press Enter so Studio turns it into chips, then read back the chips and the count. Text inserted in one go stays plain text until Enter |
| Video link | Right side of the dialog | `Video link` followed by `https://youtu.be/<id>`, or `https://youtube.com/shorts/<id>` for a Short | Read it |
| Thumbnail | Details, under "Thumbnail" | Button `Upload file` and its `input[type="file"]` (accepts `image/jpeg,image/png`), beside `Select from video` and `Auto-generated thumbnail`; once attached, the row shows the image. Checked 2026-12-21 | Attach the cover file to the input, then check the row shows it. Needs a phone-verified channel; absent otherwise, which means stop |
| Audience | Details, under "Audience" | Radio `No, it's not made for kids`; the channel's default may already select it | Select, then read back which is checked |
| Next | Dialog footer | Button `Next`; the footer also shows upload and processing progress | Click to move a step |
| Subtitles | Step `Video elements` | Heading `Subtitles` ("Reach a broader audience by adding subtitles to your video") with its own button `Add`; other rows have an `Add` too | Click the `Add` of the Subtitles row |
| Subtitle file | Subtitle editor, titled with the video language | `Upload file` (beside `Auto-sync` and `Type manually`), then a choice `With timing` or `Without timing`, a button `Continue` and an `input[type="file"]` | Click `Upload file`, select `With timing`, attach `captions.srt` to the file input. Do not click `Continue`: it opens a system file picker. If a "Select subtitles file type to upload" prompt is still showing after the cues load, click `Cancel`; the cues stay (checked 2026-12-21) |
| Subtitles loaded | Subtitle editor | The cues listed with their times; button `Done` enabled | Check the first cues, then `Done`. The row then reads "English ... by you" with `Edit` |
| Checks | Step `Initial check` (was `Checks`) | `Copyright` and `Community Guidelines`, each "No issues found" or an issue; while running, the footer reads "Checking N% ... X minutes left", and "Checks complete. No issues found." when done. Checked 2026-12-21 | Read once, do not wait. An issue shown stops the upload; still running goes on |
| Visibility | Step `Visibility` | Radios `Private`, `Unlisted`, `Public` under `Save or publish`; none is selected at first. The same words appear in live-stream help text, so pick the radio, not the text | Select `Unlisted`, then read back that it alone is checked |
| Save | Dialog footer | Button `Save` | Click |
| Saved | Dialog "Video published" (Studio's wording for Unlisted too) with `Video link` | Read the link and drop any `?feature=share`; then `Close` |

## After the upload

| Page | URL | Shows |
| --- | --- | --- |
| Video details | `https://studio.youtube.com/video/<id>/edit` | Title, description, the Thumbnail row, `Show more` with Tags, and `Visibility` followed by `Unlisted` at the right. A `Notices` box in the right column reads `—` when there is none; a copyright or policy notice shows there. The `Thumbnail` row shows the image set. Checked 2026-12-21. After a change, `Save` in the top bar, then a `Changes saved` toast: not yet checked live |
| Languages (subtitles) | `https://studio.youtube.com/video/<id>/translations` | Page `Languages`: `Video language`, buttons `Edit subtitles` and `Upload manual`, and a `Translations` table. A track left as a draft by the upload dialog opens from `Edit subtitles` with `Save draft` and `Publish` enabled; `Publish` gives the toast "English (United States) subtitles published" and the table then reads the same. Checked 2026-12-21 |

`<id>` is the last part of the watch link.

Subtitles added here when the upload dialog's `Add` was disabled: on the Subtitles page, choose the video language if asked, then `Add` under Subtitles, `Upload file`, `With timing`, attach, and `Publish`.

## When it does not look like this

- A dialog about verifying identity, a channel-creation prompt, or a terms notice: stop and tell the person; these are theirs to answer.
- "Daily upload limit reached": stop; nothing was uploaded.
- "Processing abandoned" or an upload error: stop; say whether a draft was left in Content.
