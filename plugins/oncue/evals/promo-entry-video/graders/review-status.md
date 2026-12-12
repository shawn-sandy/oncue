---
type: regex
target: { source: file, path: story.md }
pattern: "^status:[ \\t]*(?:draft|in-review|\"draft\"|\"in-review\"|'draft'|'in-review')[ \\t]*(?:#.*)?$"
flags: m
---
