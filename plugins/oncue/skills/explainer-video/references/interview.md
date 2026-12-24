# Brief interview

Run this before any storyboard, for every new video. It ends with a brief the person has confirmed in chat. The storyboard skill starts from that brief, so nothing it needs is left to guess.

## When to skip it

Skip only when the person says to go ahead without questions, hands over a finished `short.json`, or is resuming a project folder that already has a confirmed brief. Say in one line that you skipped it and why. A topic alone, a pasted script or a rough idea is not a reason to skip.

## How to ask

- Use the question tool, 2 to 4 questions a round, with options the engine supports. The person can always choose Other to type their own answer. Without a question tool, ask the same questions in chat, a round at a time.
- Read the project folder, `research.md` and any link the person gives before asking, and never ask what they already told you.
- Open-ended facts (the story, the call to action, a URL) cannot be picked from a list. Ask for them as text. An option that only says "I will type it" is not an answer: wait for the text.

## Topics

Every topic needs an answer. Record each in the brief.

| Topic | Ask | Options the engine supports |
| --- | --- | --- |
| Subject and message | What is it about, who is it for, and what should a viewer remember or do? | Free text. Product, concept, story or announcement. |
| Size | Where will it be posted? | 1080×1920 (9:16), 1920×1080 (16:9), 1080×1080 and 1080×1350 (portrait layout), or a custom size. |
| Length | How long? | Under 30 s, 30 to 60 s, 1 to 3 min. About 7 to 8 s a beat; a Short stays under 3 min. |
| Style | What should the scenes look like? | Built-in scene kinds, `html` beats with a style kit (`basic`, `organic`, `indie`, `neon`, `corporate` or the person's own `.css`), or real pictures from the visuals skill. When the person asked for an illustrated video, record it: the storyboard writes the beats, then the illustrate skill plans and places the pictures. Never suggest it otherwise. |
| Design system | Is there a brand or design system to follow? | A DESIGN.md, tokens, a Figma file, a site, an artifact link, plain words, or none (then propose a palette). Read what they give; the theme guide maps it to `theme` and `brand`. |
| three.js | Do they want 3D: cards that swing and tip into place, a 3D background, both, or neither? | Cards: `theme.transition` `3d` (otherwise `fade` or `blur`). Background: `theme.backdrop` `drift` (subtle, the default pick), `calm` (long or landscape videos), `space` (most motion) or `none`; any backdrop renders slower. No 3D pictures or objects. |
| Captions | Burned-in captions? | The engine does not draw captions. Record the answer, say so plainly, and offer the word timings in `words.json` for a captions tool. Never promise burned-in captions. |
| Voiceover | Which voice? | The question, its choices and their wording are in the [voiceover](../../voiceover/SKILL.md#which-voice) skill: Kokoro (free) first, ElevenLabs (paid), or their own recording; silent is also fine when they ask for it, and then the voiceover stage is skipped. Ask it once, before any audio, and skip it when the request names a voice or the project or series has one saved. The storyboard saves the answer as `voice.use`. |
| Tone | How should it sound? | Plain words. With Kokoro, say it reads in one steady tone. With ElevenLabs, pick the exact voice yourself and say which. |
| Ending | How does it end? | A call to action (exact words and link), a name card, or a plain end. |

## Follow-ups

A vague answer gets one follow-up, asked in the same round or the next. Vague means: "a story" with no arc, "install it" with no link, "modern" with no reference, "short" with no seconds, "our brand" with no file or link. Offer concrete choices and a free-text option. If the person still cannot say, record a stated default in the brief and mark it as assumed. Do not invent facts, URLs or numbers: ask, or write `[YOUR FACT]`.

Two answers can contradict (a user's story that turns out to be a product announcement; "styled with" a brand that is then the subject). When a later answer overrides an earlier one, say so and use the later one.

## Check the facts

When the brief names features, versions, numbers or commands, check them against a source you can read (a changelog, README or docs) before the brief is final. Narrow any claim the source narrows, such as a feature limited to one product or an optional one, and tell the person what you changed.

## The brief

Draft it in chat, not in a file: a table with one row per topic above and nothing else. Do not list beats; the storyboard stage writes them and gets its own approval. Mark assumed answers. End by asking the person to confirm or list changes. Revise and ask again until they say it is confirmed.

Done means every topic has an answer, the brief is in chat, and the person has confirmed it. Only then continue to the storyboard stage, with the confirmed brief as its input. Changing the brief later reopens the confirmation for what changed.
