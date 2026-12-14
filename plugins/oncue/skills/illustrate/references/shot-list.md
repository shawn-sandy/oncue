# The shot list: shots.md

`shots.md` sits beside `short.json` and is the plan for every picture in an illustrated video. The illustrate skill is the only skill that writes it. Other skills read it, for example to refuse to build a deck or a video while a shot is still a placeholder.

## Layout

```markdown
# Shots

Source: generated | photos | mix
Style: <brand.art's style, such as editorial-photo; each shot's prompt comes from the engine's art command>
Budget: <credits the person allowed for this video, or "none" for photos only>
Spent: <running total of credits, updated after every generation>

| Beat | Opens with | Picture | Source | Camera | Words | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | "Timelines take hours" | A woman at a kitchen table at night, laptop turned away, head in her hands | generated | in, on "hours" | title: Hours, not minutes | planned |
| 5 | "Record the voiceover" | Hands on a desk microphone in a small home studio, morning light | photo | right, on "transcribes" | - | placed: images/beat-05.jpg |
```

The `Style`, `Budget` and `Spent` lines matter only when a shot is generated. A video of photos needs `Source: photos` and the table.

## Columns

- **Beat**: the beat's number in `short.json`, counting from 1.
- **Opens with**: the first three to six words of that beat's `vo`, quoted exactly. This is how a shot finds its beat again after beats move.
- **Picture**: what the picture shows, in one sentence: who, where, doing what. People, places, objects and moments only, never a screen's contents (the Truth rules in `../../visuals/SKILL.md`, section 2).
- **Source**: `generated` or `photo`. Ask every time; never assume.
- **Camera**: the move and the word it starts on. The move is `in` (push in to focus), `out` (pull out to reveal), `left` or `right` (pan to follow), `up` or `down` (tilt) or `still` (rest). The word must be in that beat's `vo`. With no word, the move starts with the beat.
- **Words**: the `title` and `caption` the beat shows on screen, if any. Words are real text in the beat, never drawn inside the picture.
- **Status**: `planned` (the beat is still a placeholder), `placed: <src>` (the beat is a `picture` beat with that file), or `kept as <kind>` for a beat that stays a fixed kind such as `steps` or `cta`.

## Matching a shot to its beat

Before placing or reshooting a shot, check that its quoted words still open that beat's `vo`, ignoring case and punctuation:

- They open the same beat: go ahead.
- They open a different beat: the beats moved. Say which beat they open now, update the Beat number, and go ahead only when the person agrees.
- They open no beat: the narration changed. Stop and ask which beat the shot belongs to.

When beats are added, removed or reordered, update every Beat number and quote in the same edit.

## Finished

An illustrated video is finished only when no row says `planned`. The deck and the video wait for every picture.
