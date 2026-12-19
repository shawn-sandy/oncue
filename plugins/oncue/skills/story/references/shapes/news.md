# Shape: news

The latest news, told straight: what happened, why it matters, and where it came from. Breaking or recent news, such as a product launch, a release or an announcement, not long-form investigation. It can carry one story in depth or a roundup of several.

The news is the main character. Like the explainer, it needs no named person; unlike every other shape, every line about the world is reported fact with a source and a date.

## Fits when

The subject is something that just happened or was just announced, and the reader wants to know what it is and why it matters: a launch, a release, an update, a deal, a result. It suits `inform` and `announce`. Pick another shape when the point is how something works (explainer), a person's change (problem and fix, before and after), or an offer (the promo shapes). Investigative or opinion pieces are out of scope.

## Single story or roundup

Set by `news_stories` in `story.md`, from the person's words, never fixed by the shape:

- **1 (single):** one story told with room to breathe, using more of the piece pool.
- **2 or more (roundup):** each story gets its own short block, in the order that matters most to the audience. The lead story may run longer than the rest; no story's length is fixed.

Without an answer, count the stories the person named; a bare topic ("the latest Samsung news") is one story unless they ask for a roundup. Keep a roundup to the stories that fit 250 to 400 words; past that, offer a second video.

## Real or made up

Set by `news_kind` in `story.md`:

- `real` (default): researched. Every story is looked up before writing (story skill, section 3), and each one keeps its source and its date in Facts used. `news_as_of` records the date the research was done, because news goes stale.
- `fictional`: the person said it is made up, satire, a parody or a pretend scenario. Skip the research and write from their premise, but label it: the Logline, the Social post and the first beat say it is satire or fiction, and the storyboard puts a "Satire" or "Fiction" tag on screen. Never write a made-up quote for a real person, and never present a made-up event about a real company, product or person as if it happened.

When it is unclear whether the news is real, treat it as real and research it. When research cannot confirm a story, say so and ask before writing it; never fill the gap.

## Arc

1. **The headline (fixed).** The news in one line, as it would lead a bulletin, with the newest or biggest story first. For a roundup, it can name how many stories are coming.
2. **The stories, from the piece pool.** For each story, pick the pieces it needs, use each at most once per story, and order them to tell it best. A single story usually uses three to five; a roundup story one to three.
3. **The sign-off (fixed).** One line that closes the bulletin: what to watch for next, only when sourced, or the one thing the reader should remember. The video's ask still goes in The ask.

### The piece pool

| Piece | What it does |
| --- | --- |
| What happened | The news itself: who did what, and when, in one or two plain sentences |
| Key details | The facts that make it concrete: names, numbers, prices, dates, availability, all copied exactly from the source |
| Why it matters | What changes, and for whom |
| Context | What came before, or how it compares, in a line or two |
| What's next | Release dates, rollouts or follow-ups the source states, never a guess |
| Reaction | What the company, an expert or a named outlet said, quoted only from a source |

What happened is in every story. Everything else is chosen for that story.

### Source lines

Every real story carries a short source line, the outlet or the company and the date ("Samsung newsroom, Dec 18"), kept in Facts used and passed to the storyboard to show on screen. A story with no source is not reported; it is cut or marked `[YOUR FACT]`.

## Pictures

Set by `news_photos` in `story.md`, from the person's words, and easy to change later:

- `own`: the person's photos, such as product shots or press-kit images they supply.
- `generated`: illustrative art. It never stands in for a photo of the real product, person, logo or event (the visuals skill's Truth rules); it shows the idea around the news, and the storyboard captions it "Illustration".
- `mix` (default): the person's photos where they have them, illustrative art for the rest.

Press and news photos found online are usually copyrighted: use one only when the person supplies it or its licence allows it, with the credit the visuals skill records.

## The cover

No preset news cover. The cover is designed by the cover skill like any other, from what the person describes, and may use their own image. Do not add a "breaking" banner or a news look unless the person asks for one.

## Opens with

The headline, in plain words, not a greeting and not "In today's news".

## Ends with

The sign-off line.

## Avoid

- Unsourced facts, rumours presented as news, or leaks treated as confirmed. Say "reported" and name who reported it when only one outlet has it.
- Opinion dressed as news. No hot takes; that is the vlog.
- Hype: "game-changer", "revolutionary", "you won't believe". Report what it does.
- Stale news shown as new. Use the source's date, and `news_as_of` for when it was checked.
- A fixed recipe. Do not use the same pieces in the same order for every story.
- Made-up news that could pass as real.

## In the storyboard

The headline → the hook beat, with the headline on screen. For each story, a short title card or lower-third with that story's headline, then one beat per piece in the story's order: what happened → a statement or picture beat; key details → a card or list beat with the exact numbers; why it matters, context, what's next → a card or statement each; reaction → a quote card with its attribution. Each story's source line goes on screen on its last beat (a caption or small text), and pictures follow `news_photos`. A roundup marks where each story starts so the viewer can follow along. For `news_kind: fictional`, the first beat carries the "Satire" or "Fiction" tag. The sign-off → its own beat before the cta; the ask → the cta. The narration may speak to the viewer ("you") as any script does; the story itself does not.
