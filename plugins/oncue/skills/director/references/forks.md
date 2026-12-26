# The forks

One row per creative choice the director makes. Every fork gets three options, compared as text before anything is paid for. Only the winner is generated. Log each fork with the ledger's `decide` command as soon as it is picked, before acting on it.

| Fork | Stage skill | Options | Compared on | Costs credits | A series guide fixes it when |
| --- | --- | --- | --- | --- | --- |
| Name and folder | [new-project](../../new-project/SKILL.md) | 3 titles, each with its folder slug | Says the idea in a few words, reads aloud cleanly, not already used in the project | No | Never: each episode has its own name |
| Story shape | [story](../../story/SKILL.md) | 3 shapes, each drafted as a real story (by helpers when the session can start them) | Fits the purpose and the idea, carries the ask, no claim the facts do not support | No | The guide names a shape for every episode |
| Beats | [storyboard](../../storyboard/SKILL.md) | 3 beat outlines from the picked story | Every beat earns its seconds, the hook lands in the first beat, the ask survives, the length fits the brief | No | Never |
| Cover idea | [cover](../../cover/SKILL.md) | 3 one-sentence shot ideas | Readable at thumbnail size, says the story's subject, fits the project's art style | Yes with ElevenLabs, one picture for the winner. The host's own image tool: one picture, through the ledger only if it charges credits. No with Opus 5.6 (all three ideas show inanimate things only) or their own photo. No in a free run: the three options are drawn covers | The guide fixes the cover style; the idea is still picked |
| Voice | [voiceover](../../voiceover/SKILL.md) | 3 voices from the voice list, matched to the story's tone file | Description fits the tone's "In the voiceover" notes and the audience | Yes, one take. Kokoro: one option, fixed by the person's choice of voice, no ledger call and cost 0 | The guide names the narrator |
| Sound kit | [foley](../../foley/SKILL.md) | 3 presets | Fits the tone and pace; fewer sounds for a calm story | No | The guide names the kit |
| Music | [music](../../music/SKILL.md) | 3 tracks from the search | At least as long as the video, license allows the post, mood words match the tone. Not chosen by ear: say so in the log | No | The guide names a track: use it when it is long enough |

## Judging

The judge reads the options and the brief, nothing else. When the session can start a helper, the judge is a fresh helper that has not seen the director's reasoning; otherwise the director judges in the same session and the log's Note line says so. The judge answers with the pick and one sentence of reason. A tie goes to the option that costs less, then to the one closest to the brief's words.

## Fixed by the guide

A fork the series guide fixes has one option. Log it with the pick, the reason "fixed by the series guide", and no Redo line.

## Kinds for the ledger

| Paid call | Ledger kind | Estimate to pass |
| --- | --- | --- |
| Voiceover take | `speech` | The tool's estimate, or 15 credits a second of script read aloud |
| Transcript of the take | `transcript` | The tool's estimate (the floor covers the usual gap) |
| Cover picture | `image` | The tool's estimate for one picture at the cover size |
| Any other generation | `other` | The tool's estimate |

Set the picture size on the call itself. A size left at the generator's default came back in the wrong shape in the 007 run and had to be bought again.
