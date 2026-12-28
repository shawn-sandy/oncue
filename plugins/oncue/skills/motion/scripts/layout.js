// @ts-check
/**
 * Runs inside the scene page. Returns what is wrong with the frame now on screen: text off the frame, a stroked line
 * through text, or text low or far right where the Shorts buttons and captions sit. Elements inside [data-camera]
 * move out of view on purpose, so they are judged only on the finished frame.
 */
/** @type {any} */ (window).LAYOUT = (/** @type {{ safe: { right: number, bottom: number }, last: boolean }} */ { safe, last }) => {
  const W = innerWidth, H = innerHeight;
  const seen = (/** @type {Element | null} */ e) => {
    for (; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) < 0.1) return false;
    }
    return true;
  };
  const skip = (/** @type {Element} */ e) => !last && !!e.closest("[data-camera]");

  /** @type {{ rect: DOMRect, label: string }[]} */
  const texts = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement, label = (n.textContent ?? "").trim();
    if (!el || !label || el.closest("style,script") || !seen(el) || skip(el)) continue;
    range.selectNodeContents(n);
    for (const rect of range.getClientRects()) if (rect.width > 1 && rect.height > 1) texts.push({ rect, label: label.slice(0, 40) });
  }

  const problems = new Set();
  for (const { rect: r, label } of texts) {
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) problems.add(`text off the frame: "${label}"`);
    else {
      if (r.bottom > H - safe.bottom + 1) problems.add(`text set too low, where the captions and buttons sit: "${label}"`);
      if (r.right > W - safe.right + 1) problems.add(`text too far right, where the buttons sit: "${label}"`);
    }
  }

  for (const line of document.querySelectorAll("svg path, svg line, svg polyline, svg polygon, svg circle, svg ellipse, svg rect")) {
    const shape = /** @type {SVGGeometryElement} */ (line);
    const s = getComputedStyle(shape), m = shape.getScreenCTM();
    if (!m || s.stroke === "none" || parseFloat(s.strokeWidth) === 0 || shape.closest("defs,marker,clipPath,mask") || !seen(shape) || skip(shape)) continue;
    const length = shape.getTotalLength();
    // A dash pattern longer than the outline with a full offset is a line not drawn yet.
    const drawn = s.strokeDasharray === "none" || !s.strokeDashoffset ? length : Math.max(0, length - Math.abs(parseFloat(s.strokeDashoffset)));
    const scale = Math.hypot(m.a, m.b) || 1;
    for (let d = 0; d <= drawn; d += 4 / scale) {
      const q = shape.getPointAtLength(d).matrixTransform(m);
      for (const { rect: r, label } of texts) {
        const inset = r.height * 0.2;
        if (q.x > r.left + 2 && q.x < r.right - 2 && q.y > r.top + inset && q.y < r.bottom - inset) problems.add(`a line runs through "${label}"`);
      }
    }
  }
  return [...problems];
};
