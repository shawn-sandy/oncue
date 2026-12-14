# Shape: vlog

A creator talks in their own first person about something they built, are trying, or are thinking about. This shape and the letter are the only ones not told in the third person. The Story is the creator's own account, as they would tell it to camera, but written to be read: a creator's post, not a script.

The structure is flexible. Only the opening hook and the sign-off are fixed; the middle is built from the beat pool below, chosen and ordered to fit the subject, purpose and tone.

## Fits when

The subject is best told by the person who made it or lives with it: a build log, a new feature from the builder's side, an idea being worked through, a reaction to something new, a quick explainer from someone who uses it.

## The creator

A named creator with a role ("Maya, who builds the plugin's render engine"), invented unless the person names themselves or supplies a creator with permission. When the person asks for the vlog in their own voice ("my vlog", "as me"), the creator is the person, and only what they supply about themselves is used.

## Arc

1. **Hook (fixed).** One line that gives the reader a reason to stay: a surprise, a question, a claim the creator will back up.
2. **The middle, from the beat pool.** Two to four beats, picked for this subject. Use each at most once, in the order that tells this story best.
3. **Sign-off (fixed).** The creator wraps up in their own words: what they'll do next, or what they hope the reader takes away. The video's ask still goes in The ask, not here.

### The beat pool

| Beat | What it does | Usual role |
| --- | --- | --- |
| What I built | The feature or video in plain words, from the maker's side | host |
| What I'm thinking about | An idea, question or topic being worked through, with nothing built yet | host |
| Demo | The thing working, described as the creator shows it | B-roll |
| Example | One concrete case that makes the point land | B-roll |
| Hot take | A clear opinion the creator stands behind | host |
| Honest moment | A bug, surprise or trade-off that makes it real | host |
| Question to the viewer | Something the creator wants the audience to answer | host |

### Flavours

A flavour weights the pool; it does not fix an order. Pick one from the request, or let the person name it, and record it as `vlog_flavour` in `story.md`. When none fits, use `custom` and say which beats you chose.

| Flavour | Leans on |
| --- | --- |
| build-log | What I built, demo, honest moment |
| thinking-out-loud | What I'm thinking about, hot take, question to the viewer |
| quick-explainer | Example, demo |
| reaction | Hot take, example, question to the viewer |

## The host

An on-screen host is optional, set by `host` in `story.md`:

- `none` (default): the vlog plays as the creator's first-person voiceover over B-roll. Every beat is shown with OnCue's own scenes and pictures.
- `generated`: a talking-head presenter appears on host beats. The [host](../../../host/SKILL.md) skill designs the project's presenter and renders its talking clip after the voiceover. The engine then shows the presenter full frame on host beats and in a corner bubble on B-roll beats.

The story reads the same either way. The host setting only changes how the storyboard shows the beats.

## Opens with

The hook, in the creator's voice, already mid-thought: "I spent the weekend trying to make captions land on the exact word, and it nearly worked the first time."

## Ends with

The sign-off, still in the creator's voice.

## Avoid

- A list of features dressed as a vlog. The creator has a point of view and something happens.
- A fixed order. Do not reach for "what I built, demo, honest moment" every time; choose beats for this subject.
- A hot take about a real product, person or company that the facts do not support.
- Invented results, user numbers or quotes from real people. The creator's opinions are fiction; what the subject does is fact and needs a source.
- The ask in the sign-off. It stays in its own section.

## In the storyboard

The hook → the hook beat. Each pool beat → one storyboard beat for a short vlog, or several consecutive beats when the target length or the storyboard's beat count needs more time, keeping the story's content and order; demo and example beats are B-roll scenes (steps, terminal, image, chat), and the others are cards or statements in the creator's voice. The sign-off → the cta. The narration stays in the creator's first person and may speak to the viewer ("I", "you"), unlike other shapes. With `host: none`, every beat keeps a normal scene and the voiceover carries the creator. Give each beat a `role` ("host" or "broll") in `short.json` and in the beat list you show for review, so a host can be added later without rewriting the script.
