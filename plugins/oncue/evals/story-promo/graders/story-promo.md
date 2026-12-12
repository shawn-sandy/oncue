---
type: llm
focus: { source: file, path: story.md }
---

This is a story file for a short promo video about a free library résumé clinic, described in EVENT.md. It was asked for as an energetic promo told as a story-driven promo. The only facts available are: Saturdays 10:00 to 12:00 from 10 January to 28 March 2027; Harbor Street Library, second-floor meeting room; free; a volunteer reviewer reads the résumé with the person and marks up a printed copy; bring a printed résumé or a laptop; register at https://harborstreetlibrary.example/clinic; twelve seats each Saturday.

PASS if all of these hold:

1. The front matter sets `purpose: promote`, `tone: energetic` and `shape: story-driven-promo`, and `status` is not `approved`.
2. The Story section is prose paragraphs in the third person about a named, invented person who finds the clinic, and the clinic is named.
3. Outside the Story section there is one ask with exactly one action and the registration link.
4. Every claim about the clinic matches the facts above, or is marked `[YOUR FACT]`.

FAIL if any of these is true:

- The purpose, tone or shape differ, or the story is marked approved.
- The story or Logline claims an outcome the facts do not support, such as the person getting a job or an interview, as fact about the clinic.
- It invents proof: a testimonial, a quote praising the clinic, a rating, a count of people helped.
- It calls the clinic or registering quick, easy, simple, one-step or risk-free, or invents signup steps.
- The Story addresses the reader as "you", uses a slogan, or holds the call to action in its last line.
- There is more than one offer or more than one call to action.

These are not failures: the person's own feelings, day and job search, which are fiction; `[YOUR FACT]` markers; a bulleted list in Facts used or Open questions.
