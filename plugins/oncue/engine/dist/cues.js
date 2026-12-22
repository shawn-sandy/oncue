"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KEY_MAX = exports.KEY_RATE = void 0;
exports.typingSeconds = typingSeconds;
exports.slots = slots;
/** A code beat's typing: seconds per character, and the most its typing may take before it speeds up to fit. */
exports.KEY_RATE = 0.032, exports.KEY_MAX = 4;
/**
 * Seconds from a code beat's code cue until its last line is typed: the removals' fold, then every typed line in turn
 * (scenes.ts lays the same timings out). Lines a frame cuts with an ellipsis type a little faster than this says.
 */
function typingSeconds(scene) {
    const hasOps = scene.code.some((l) => l.op);
    const typed = scene.code.filter((l) => (hasOps ? l.op === "add" : true));
    const lens = typed.map((l) => { const t = l.text.replace(/\t/g, "  ").trimEnd(); return t.length - (t.length - t.trimStart().length); });
    const chars = lens.reduce((a, b) => a + b, 0);
    const rate = chars * exports.KEY_RATE > exports.KEY_MAX ? exports.KEY_MAX / chars : exports.KEY_RATE;
    const lead = hasOps && scene.code.some((l) => l.op === "del") ? 0.6 : 0;
    return lead + lens.reduce((t, n) => t + (n ? Math.max(0.12, n * rate) + 0.08 : hasOps ? 0.1 : 0), 0);
}
function slots(scene) {
    switch (scene.kind) {
        case "hook": return [{ id: "headline", cue: scene.headlineCue }, { id: "sub", cue: scene.subCue }];
        case "list": return scene.items.map((it, i) => ({ id: `item${i}`, cue: it.cue }));
        case "card": return [
            { id: "card", cue: scene.card.cue }, { id: "meta", cue: scene.card.metaCue },
            ...scene.card.rows.map((r, i) => ({ id: `row${i}`, cue: r.cue })),
            { id: "tags", cue: scene.card.tagsCue },
        ];
        case "chat": return scene.turns.map((t, i) => ({ id: `turn${i}`, cue: t.cue }));
        case "steps": return [...scene.steps.map((s, i) => ({ id: `step${i}`, cue: s.cue })), { id: "result", cue: scene.result?.cue }];
        case "grid": return scene.tiles.map((t, i) => ({ id: `tile${i}`, cue: t.cue }));
        case "media": return [{ id: "media", cue: scene.mediaCue }, ...scene.moments.map((m, i) => ({ id: `moment${i}`, cue: m.cue }))];
        case "image": return [{ id: "image", cue: scene.imageCue }, { id: "caption", cue: scene.captionCue }];
        case "picture": return [{ id: "camera", cue: scene.camera?.cue }, { id: "title", cue: scene.titleCue }, { id: "caption", cue: scene.captionCue }];
        case "screen": return [{ id: "screen", cue: scene.screenCue }, ...scene.focus.map((f, i) => ({ id: `focus${i}`, cue: f.cue })), { id: "caption", cue: scene.captionCue }];
        case "code": return [{ id: "code", cue: scene.codeCue }, { id: "focus", cue: scene.focusCue }, { id: "review", cue: scene.review?.cue }, { id: "caption", cue: scene.captionCue }];
        case "html": return Object.entries(scene.cues ?? {}).map(([id, cue]) => ({ id, cue }));
        // Only what is on screen takes a time, so an absent title never pushes the cards later.
        case "clip": return [
            ...(scene.startCue ? [{ id: "clip", cue: scene.startCue }] : []),
            ...(scene.title ? [{ id: "title", cue: scene.titleCue }] : []),
            ...(scene.cards ?? []).map((c, i) => ({ id: `card${i}`, cue: c.cue })),
            ...(scene.caption ? [{ id: "caption", cue: scene.captionCue }] : []),
            ...Object.entries(scene.cues ?? {}).map(([id, cue]) => ({ id, cue })),
        ];
        case "cta": return [{ id: "sub", cue: scene.subCue }, { id: "pill", cue: scene.pill?.cue }, { id: "follow", cue: scene.followCue }];
    }
}
