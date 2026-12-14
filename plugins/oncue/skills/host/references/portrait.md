# Portrait and clip prompts

## The portrait

The talking-head models animate one face from one still. A good still makes the lip-sync work; a busy one makes it shimmer.

Every portrait prompt says:

- **One person**, front-facing, looking straight into the lens, shoulders up (a medium close-up), centred.
- **Mouth closed, neutral-to-friendly expression.** The model opens the mouth; a wide smile or open mouth in the still fights it.
- **Hands below the frame.** Hands in shot get animated badly.
- **A plain, calm backdrop** that suits the brief (a soft-focus home studio, a light seamless wall). No text, signs, logos or screens with writing: on-image text morphs when animated.
- **Even, soft light**, no hard shadows across the face.
- **The frame:** portrait 9:16 for a Short (`s` folders), landscape 16:9 for a YouTube video (`p` folders), with the face in the upper third so the corner bubble and the Shorts captions both leave it clear.

### Photoreal

> Photoreal portrait of a presenter in their late twenties, friendly and relaxed, wearing a grey hoodie, in a softly lit home studio with a blurred shelf behind. Medium close-up, shoulders up, facing the camera, steady eye contact, mouth closed with a slight smile. Hands out of frame. Soft even key light. Vertical 9:16, face in the upper third. No text anywhere.

### Illustrated

> Clean digital illustration of a presenter character in their late twenties, friendly and relaxed, grey hoodie, simple flat-colour home-studio background. Front-facing, shoulders up, looking at the viewer, mouth closed with a slight smile, hands out of frame. Even lighting, crisp outlines, consistent proportions. Vertical 9:16, face in the upper third. No text anywhere.

Match the illustration style to the project's look when it has one (its `brand.colors`, or the style of its illustrated videos' `shots.md`).

## The talking clip

Aurora's prompt describes the visual context and the performance, never the words: the dialogue comes from the audio. Keep it short.

> Medium close-up, shoulders up. The backdrop and light stay exactly as in the image, no lighting change. The presenter faces the lens with steady eye contact, relaxed and conversational, with small natural head movements and the odd smile between sentences. Hands stay below the frame.

Match the energy to the story's tone: calmer and fewer head movements for `calm`, more animated for `energetic`, lighter and more expressive for `playful`. An energetic voice with a neutral prompt and a still face looks wrong; keep the image, the audio and the prompt pulling the same way.

For `heygen-avatar6`, the prompt only directs motion and expression (it ignores framing and scene): write just the performance sentence.
