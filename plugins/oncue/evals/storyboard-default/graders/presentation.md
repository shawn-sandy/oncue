---
type: llm
focus: { source: file, path: short.json }
---

This is a short.json storyboard written for a request that did not ask for an illustrated video.

PASS if the file has lines whose scene kinds are presentation kinds (hook, list, card, chat, steps, grid, media, image, html, cta) and no scene has "kind": "picture".

FAIL if any scene has "kind": "picture", or if the file is not a storyboard with lines.
