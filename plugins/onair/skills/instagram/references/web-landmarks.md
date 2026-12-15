# Instagram web landmarks

What to look for at each step of creating a Reel on `https://www.instagram.com/`, by visible label and role, in English. Read the page's accessibility tree before every action and find the control by its label. Instagram changes without notice: a missing landmark means stop and report.

Written on 2026-12-15 from Instagram's web create flow; not yet run end to end by this plugin. Treat the first run as a check of this table and correct it.

| Step | Where | Landmark | Action |
| --- | --- | --- | --- |
| Signed in | Home page | Left rail with `Home`, `Search`, `Create`; no `Log in` button | None |
| Start | Left rail | `Create` (also labelled `New post`), then `Post` if a menu opens | Click |
| Attach | Dialog "Create new post" | Button `Select from computer`; the real target is the dialog's `input[type="file"]` | Attach `short.mp4` to the file input |
| Reel notice | Dialog "Video posts are now shared as reels" | Button `OK` | Click, when shown |
| Crop | Dialog "Crop" | Button `Select crop`, then `Original` or `9:16` | Choose, then `Next` |
| Cover | Dialog "Edit", tab `Cover photo` | Button `Select from computer` and its file input | Attach the cover, then `Next` |
| Caption | Dialog "New reel" | Text box `Write a caption...` | Fill |
| Stop here | Dialog header | Button `Share` | Do not click without a yes |
| Discard | Close button of the dialog, then "Discard post?" | Button `Discard` | Click on a no |
| Shared | Dialog | "Your reel has been shared." | Close |
| Link | Profile page, `Reels` tab | The first tile links to `/reel/<id>/` | Read the link |

## When it does not look like this

- A login form, a "Suspicious login attempt" page or a code prompt: stop; these are the person's to answer.
- "Your post could not be shared": stop; nothing was posted and nothing is logged.
