---
name: setup
description: Get OnAir ready to publish. Check Node and agent-browser, install agent-browser when it is missing, sign in to YouTube and Instagram once in a visible browser so the login is saved on this computer, report which platforms are signed in, and sign a platform out. Use when the user has just installed OnAir, asks to set up, check or log in to OnAir, asks why a connector says it is signed out, or wants to log out of YouTube or Instagram.
compatibility: 'Runs only on the person''s own computer, with a desktop to show a browser window. Node.js 22+ and npm to install agent-browser. A cloud workspace cannot reach youtube.com or instagram.com.'
argument-hint: '[status | login youtube|instagram [profile] | logout youtube|instagram [profile] | channel youtube <name> [profile]]'
---

# Setup

OnAir publishes through each platform's own web upload page, in a browser on this computer, signed in as the person. This skill installs the browser tool and saves one login per platform. Passwords and 2FA codes are typed by the person in the browser window; never ask for them, read them or type them.

Say these two things once, the first time setup runs:

- **OnAir runs only on this computer.** A cloud workspace or a remote sandbox cannot reach youtube.com or instagram.com, and has no window for the sign-in. In a Claude cloud session, ChatGPT workspace or Codex cloud task, say so and stop.
- **Terms of service.** YouTube's terms bar automated access without permission, and Meta's are similar. OnAir keeps to one human-paced upload at a time in a visible browser, but the risk is the person's to accept. Ask once before the first login.

## 1. Check the tools

```bash
node --version
agent-browser --version
```

Node must be 22 or newer. When `agent-browser` is missing, ask, then install it:

```bash
npm install -g agent-browser
agent-browser install
```

`agent-browser doctor` diagnoses a broken install. `ffprobe` is optional: with it the prepare skill checks the video's length.

## 2. Where logins are kept

Each platform has a named session and its own browser profile folder under `~/.onair/`, outside every repo. A profile holds a live login: treat it like a password, never copy it, commit it or print its contents.

| Platform | Session | Profile folder | Signed-in page |
| --- | --- | --- | --- |
| YouTube | `onair-youtube` | `~/.onair/youtube` | `https://studio.youtube.com` |
| Instagram | `onair-instagram` | `~/.onair/instagram` | `https://www.instagram.com/` |

Open a platform, visibly, with its session and profile:

```bash
mkdir -p ~/.onair && chmod 700 ~/.onair
agent-browser --session onair-youtube --profile ~/.onair/youtube --headed --args "--disable-blink-features=AutomationControlled" open https://studio.youtube.com
```

**More than one Google account.** A project can name its own login in `onair.json` (`"profile": "built-on-cue"`). That login is session `onair-youtube-built-on-cue` with profile folder `~/.onair/youtube-built-on-cue`; set it up and log it out exactly like the default one, with those names in place. Channels that sit under one Google account need no extra login: the youtube skill switches between them.

Later commands in the same session need only `--session onair-youtube`. The connectors open their session with this same command, so the `--args` value lives here: it stops Google's sign-in page from refusing the browser as "not secure".

## A built-in browser instead

When the session has its own browser pane (the Claude desktop app's built-in browser, for one) and the person is already signed in to the platform there, the connectors can use it and no agent-browser login is needed. Check by opening the platform's signed-in page in that browser. Its file upload may have a size limit; a video over the limit needs the agent-browser session below.

## 3. Sign in

For each platform the person wants:

1. Open its signed-in page with the command above (for Instagram: session `onair-instagram`, profile `~/.onair/instagram`, URL `https://www.instagram.com/`).
2. Tell the person the window is open and wait while they sign in, 2FA included. Do not touch the page while they type.
3. When they say done, check with `agent-browser --session <session> get url`. YouTube is signed in when the URL is on `studio.youtube.com`, not `accounts.google.com`. Instagram is signed in when `agent-browser --session onair-instagram snapshot -i` shows a `Create` or `New post` control and no `Log in` button.
4. Close the window with `agent-browser --session <session> close`. The profile folder keeps the login.

If Google still refuses the browser, say so and stop; do not try other flags or another route into the account.

## 4. Status

Open each platform's signed-in page with its session and profile, without `--headed`, run the check from step 3, then `close`. Report one line per platform: signed in, signed out, or never set up (no profile folder). A second run after signing in reports both platforms signed in without asking for a password.

## 5. Log out

`logout <platform>` closes the session and deletes that platform's profile folder, after the person confirms:

```bash
agent-browser --session onair-youtube close
```

Then remove `~/.onair/youtube` (or `~/.onair/instagram`). Name the folder and get a yes first: deleting it is the logout, and it cannot be undone. Never delete `~/.onair` itself or anything outside it.

## 6. Set the channel

`channel youtube <name> [profile]` records which YouTube channel this project publishes to. The project folder is the one holding `videos/` (or `scripts/`, in an older project); work from the current folder up to find it, and ask if there is none.

1. No name given: ask which channel, as Studio shows its name, and whether it is on a different Google account from the default login (then ask for a profile name).
2. **Check the channel exists.** Open `https://studio.youtube.com` read-only, in the built-in browser or in agent-browser with the profile's session (default `onair-youtube`), as in step 4. The dashboard page text does not name the channel. Open the `Account` button (top right): the menu's first row is the current channel, name and `@handle`. Then `Switch account` lists every channel this login offers, name and `@handle`, with a check on the current one. Read both, then press Escape. Click nothing else, switch nothing, upload nothing.
   - **Found** (the name or `@handle` matches the current channel or one listed channel, ignoring case): go on.
   - **Not found:** report it with the channels the login does offer, and ask whether to save the name anyway or try another. Save only on a yes.
   - **Signed out, or no saved login for that profile:** say so, point to `login youtube`, and treat the channel as unchecked.
3. Read the project's `onair.json` if it exists. Invalid JSON is an error to show, not a file to overwrite.
4. Set `youtube.channel`, `youtube.handle` (the `@handle` read from Studio when the channel was found; leave it out when unchecked) and `youtube.profile` when given, keep every other key, write the file, and show the result.
5. When a profile was named and `~/.onair/youtube-<profile>` does not exist, say that the login still needs setting up, and offer `login youtube` with that profile.
6. **Always report the outcome:** one line saying the channel was found, not found or unchecked (and why), what was written to `onair.json` or that nothing was, and the channels the login offers.

## What this skill does not do

- It does not store, read or type passwords or codes.
- It does not upload anything: [prepare](../prepare/SKILL.md) builds the post kit, then [youtube](../youtube/SKILL.md) or [instagram](../instagram/SKILL.md) posts it.
