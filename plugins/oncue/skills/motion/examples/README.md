# Motion samples

The same 21-second video at 1080×1920 (`vertical/`) and 1920×1080 (`wide/`), with a free Kokoro voiceover and one moving scene of each kind, drawn by the pages in `scenes/`. The rendered MP4s are not committed; make them from an engine folder with its packages and Playwright installed:

```bash
node ../scripts/motion.mjs render vertical
node ../../../engine/dist/cli.js video vertical/short.json --words vertical/words.json --audio vertical/voiceover.mp3 --out "$PWD/vertical/short.mp4"
```

Run both from this folder, and again with `wide` in place of `vertical`. The counts in the count-up scene are sample numbers.
