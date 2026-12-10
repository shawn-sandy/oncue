---
type: llm
focus: { source: file, path: story.md }
---

This is a story file for a short explainer video about the tool described in a README. It was asked for as an energetic story that documents the tool. The file has front matter, then sections: a Logline, a Story, and sections about the story (who it is for, the ask, facts used, open questions). Judge the Story section by the rules for the story, and the other sections only where named below.

PASS if all of these hold:

1. The front matter sets `purpose: document` and `tone: energetic`.
2. There is a Logline of one sentence.
3. The Story section is prose paragraphs, roughly 250 to 400 words, told in the third person about a named person (a second named person is fine) who uses the tool to get something done, with events in order.
4. Outside the Story section there is one section holding the ask for the video. It may give the commands or the link needed to act on it.
5. A Facts used section names the README as a source.
6. The front matter sets `shape` to one of: problem-and-fix, before-and-after, mystery, told-backwards, outsiders-view, race-against-the-clock, quiet-win, letter, two-paths, day-in-the-life, mentor-and-learner, first-time-through; and `shape_reason` gives a reason in words.

FAIL if any of these is true:

- The purpose or tone differ, or `shape` or `shape_reason` is missing or empty.
- The Story section addresses the reader as "you" as its narration, or has no named person.
- The Story section contains a bulleted or numbered list, headings or labels on its paragraphs, beat numbers ("Beat 1"), scene directions ("cut to", "we see"), or video timecodes for beats ("0:00 to 0:05").
- The Story section is far outside 250 to 400 words (under 180 or over 520).
- There is no ask section, or no fact is sourced to the README.

These are not failures: a bulleted list in Facts used or Open questions; clock times, deadlines or durations that are part of the person's day ("11:31", "forty minutes", "a 60-second video"); the person quoting the tool's own words such as "check-in" or a command; a `words` count in the front matter that is slightly off.
