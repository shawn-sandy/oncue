"use strict";
/**
 * The html beat's markup, parsed instead of pattern-matched.
 *
 * `parseFragment` tokenizes a fragment the way the HTML tokenizer does (start and end tags, attributes split on
 * whitespace, "/" and closing quotes, comments) and refuses anything that tokenizer would read differently from
 * a simple scan: NUL, CDATA, <!DOCTYPE>, <? … >, bogus comments and tags cut off at the end. Every element and
 * attribute must then be on an allowlist, so an event handler is refused for not being listed, whatever separates
 * it from the tag name. `serializeFragment` writes the checked tokens back out with every attribute double-quoted,
 * so the page the renderer builds holds exactly what check saw.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.FragmentError = void 0;
exports.parseFragment = parseFragment;
exports.checkTokens = checkTokens;
exports.serializeFragment = serializeFragment;
exports.checkFragment = checkFragment;
class FragmentError extends Error {
}
exports.FragmentError = FragmentError;
const WS = new Set(["\t", "\n", "\f", " "]);
const ALPHA = /[A-Za-z]/;
/** ASCII-only lowercase, as the HTML tokenizer does for tag and attribute names. */
const lower = (s) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
/** Splits html into tokens, or throws FragmentError where the browser's reading could differ from this one. */
function parseFragment(source) {
    // The browser's input stream turns CRLF and lone CR into LF before tokenizing.
    const s = source.replace(/\r\n?/g, "\n");
    if (s.includes("\0"))
        throw new FragmentError("may not contain a NUL character");
    const tokens = [];
    let i = 0;
    let text = "";
    const flush = () => { if (text)
        tokens.push({ type: "text", text }); text = ""; };
    while (i < s.length) {
        const c = s[i];
        if (c !== "<") {
            text += c;
            i++;
            continue;
        }
        const next = s[i + 1];
        if (next !== undefined && ALPHA.test(next)) {
            flush();
            i = readTag(s, i + 1, false, tokens);
            continue;
        }
        if (next === "/") {
            const after = s[i + 2];
            if (after !== undefined && ALPHA.test(after)) {
                flush();
                i = readTag(s, i + 2, true, tokens);
                continue;
            }
            if (after === ">") {
                i += 3;
                continue;
            } // "</>" is dropped by the browser
            throw new FragmentError(`"</" must start a closing tag (at character ${i})`);
        }
        if (next === "!") {
            if (s.startsWith("<!--", i)) {
                flush();
                i = skipComment(s, i + 4);
                continue;
            }
            throw new FragmentError(`may not contain <!DOCTYPE>, <![CDATA[ or other <! markup (at character ${i})`);
        }
        if (next === "?")
            throw new FragmentError(`may not contain <? … > (at character ${i})`);
        // Any other "<" (a space, a digit, the end) is text to the browser too.
        text += c;
        i++;
    }
    flush();
    return tokens;
}
/** Index just past a comment that started at `<!--` (body begins at i), following the tokenizer's comment states. */
function skipComment(s, i) {
    if (s[i] === ">")
        return i + 1; // <!-->
    if (s.startsWith("->", i))
        return i + 2; // <!--->
    const a = s.indexOf("-->", i);
    const b = s.indexOf("--!>", i);
    const ends = [a >= 0 ? a + 3 : -1, b >= 0 ? b + 4 : -1].filter((n) => n >= 0);
    if (!ends.length)
        throw new FragmentError("has a comment that is never closed");
    return Math.min(...ends);
}
/** Reads a tag whose name starts at i; returns the index just past its ">". */
function readTag(s, i, end, tokens) {
    let name = "";
    while (i < s.length && !WS.has(s[i]) && s[i] !== "/" && s[i] !== ">")
        name += s[i++];
    const attrs = [];
    let selfClosing = false;
    const cut = () => { throw new FragmentError(`has a <${lower(name)}> tag that is never closed with ">"`); };
    // Before attribute name.
    for (;;) {
        while (i < s.length && WS.has(s[i]))
            i++;
        if (i >= s.length)
            cut();
        let c = s[i];
        if (c === ">") {
            i++;
            break;
        }
        if (c === "/") {
            // Self-closing start tag state: "/>" closes; anything else is read again as an attribute name.
            i++;
            if (i >= s.length)
                cut();
            if (s[i] === ">") {
                selfClosing = true;
                i++;
                break;
            }
            continue;
        }
        // Attribute name. A leading "=" belongs to the name; quotes and "<" do too.
        let attr = c;
        i++;
        while (i < s.length && !WS.has(s[i]) && s[i] !== "/" && s[i] !== ">" && s[i] !== "=")
            attr += s[i++];
        // After attribute name.
        while (i < s.length && WS.has(s[i]))
            i++;
        if (i >= s.length)
            cut();
        c = s[i];
        if (c !== "=") {
            attrs.push({ name: lower(attr), value: "" });
            continue;
        }
        i++;
        // Before attribute value.
        while (i < s.length && WS.has(s[i]))
            i++;
        if (i >= s.length)
            cut();
        c = s[i];
        let value = "";
        if (c === '"' || c === "'") {
            const close = s.indexOf(c, i + 1);
            if (close < 0)
                cut();
            value = s.slice(i + 1, close);
            i = close + 1;
            // After attribute value (quoted): whitespace, "/" or ">" follow normally; anything else starts the next
            // attribute straight away, which the loop above does too.
        }
        else if (c === ">") {
            // A missing value ends the tag.
        }
        else {
            while (i < s.length && !WS.has(s[i]) && s[i] !== ">")
                value += s[i++];
            if (i >= s.length)
                cut();
        }
        attrs.push({ name: lower(attr), value });
    }
    const tag = lower(name);
    tokens.push(end ? { type: "end", name: tag } : { type: "start", name: tag, attrs, selfClosing });
    return i;
}
/** Elements an html beat may use: layout, text, tables and static SVG. Nothing that runs, loads, embeds, submits or animates itself. */
const ELEMENTS = new Set([
    "div", "span", "p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "dl", "dt", "dd",
    "strong", "em", "b", "i", "u", "s", "small", "sub", "sup", "mark", "code", "pre", "kbd", "samp", "var",
    "blockquote", "q", "abbr", "time", "br", "hr", "wbr", "del", "ins", "figure", "figcaption", "img",
    "table", "caption", "colgroup", "col", "thead", "tbody", "tfoot", "tr", "th", "td",
    "section", "article", "header", "footer", "aside", "main", "nav", "address", "meter", "progress",
    "svg", "g", "defs", "symbol", "use", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon",
    "text", "tspan", "textpath", "image", "desc", "lineargradient", "radialgradient", "stop", "pattern",
    "clippath", "mask", "marker", "filter", "fegaussianblur", "feoffset", "feblend", "fecolormatrix",
    "femerge", "femergenode", "feflood", "fecomposite", "fedropshadow", "femorphology",
]);
/** Attributes allowed on any listed element, besides data-* and aria-*. */
const ATTRS = new Set([
    "class", "id", "title", "lang", "dir", "role", "hidden", "style", "alt", "width", "height",
    "colspan", "rowspan", "scope", "headers", "span", "start", "reversed", "type", "value", "datetime",
    "min", "max", "low", "high", "optimum",
    // SVG geometry and presentation.
    "viewbox", "preserveaspectratio", "fill", "fill-opacity", "fill-rule", "clip-rule", "stroke", "stroke-width",
    "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset", "stroke-miterlimit",
    "stroke-opacity", "opacity", "d", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "points",
    "transform", "transform-origin", "offset", "stop-color", "stop-opacity", "gradientunits", "gradienttransform",
    "spreadmethod", "fx", "fy", "fr", "patternunits", "patterncontentunits", "patterntransform", "clip-path",
    "clippathunits", "mask", "maskunits", "maskcontentunits", "filter", "filterunits", "primitiveunits", "in", "in2",
    "result", "stddeviation", "dx", "dy", "mode", "values", "operator", "k1", "k2", "k3", "k4", "radius",
    "flood-color", "flood-opacity", "font-family", "font-size", "font-weight", "font-style", "text-anchor",
    "dominant-baseline", "alignment-baseline", "letter-spacing", "word-spacing", "text-decoration", "textlength",
    "lengthadjust", "startoffset", "markerwidth", "markerheight", "refx", "refy", "orient", "markerunits",
    "marker-start", "marker-mid", "marker-end", "vector-effect", "shape-rendering", "paint-order", "visibility",
    "display", "overflow", "color", "pathlength", "rotate", "focusable", "version", "xmlns", "xmlns:xlink",
]);
/** Attributes that hold words for people (or this engine's data-*): never parsed as CSS or as a URL. */
const PLAIN = /^(?:class|id|title|lang|dir|role|alt|data-[a-z0-9-]+|aria-[a-z]+)$/;
const NAMESPACES = { xmlns: "http://www.w3.org/2000/svg", "xmlns:xlink": "http://www.w3.org/1999/xlink" };
/** Where an SVG href may appear: it must point inside the page (#id), or at a data:image/ picture on <image>. */
const HREF_ELEMENTS = new Set(["use", "image", "textpath", "lineargradient", "radialgradient", "pattern", "filter"]);
const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp|svg\+xml)[;,]/i;
/** Throws FragmentError naming the first element or attribute the fragment may not use. */
function checkTokens(tokens, rules) {
    for (const t of tokens) {
        if (t.type === "text")
            continue;
        if (!ELEMENTS.has(t.name))
            throw new FragmentError(`may not use <${t.name}>`);
        if (t.type === "end")
            continue;
        for (const a of t.attrs) {
            const why = attrProblem(t.name, a, rules);
            if (why)
                throw new FragmentError(`<${t.name} ${a.name}>: ${why}`);
        }
    }
}
function attrProblem(el, { name, value }, rules) {
    if (name === "src") {
        if (el !== "img")
            return "src is only allowed on <img>";
        if (value.includes("&") || value.includes("\\"))
            return "a src may not use & or a backslash";
        return value === "logo.png" || DATA_IMAGE.test(value) ? undefined : `src="${value}" is not allowed; use logo.png or a data:image/ URI`;
    }
    if (name === "href" || name === "xlink:href") {
        if (!HREF_ELEMENTS.has(el))
            return `${name} is not allowed here`;
        if (value.includes("&") || value.includes("\\"))
            return `an ${name} may not use & or a backslash`;
        if (value.startsWith("#") || (el === "image" && DATA_IMAGE.test(value)))
            return undefined;
        return `${name}="${value}" is not allowed; use a #reference${el === "image" ? " or a data:image/ URI" : ""}`;
    }
    if (name in NAMESPACES)
        return value === NAMESPACES[name] ? undefined : `must be ${NAMESPACES[name]}`;
    // The screen beat's own wiring: render.ts parses it as that beat's JSON and throws on anything else.
    if (name === "data-screen")
        return "data-screen belongs to the screen beat; use a screen scene";
    if (PLAIN.test(name))
        return undefined;
    if (!ATTRS.has(name))
        return `${name} is not an allowed attribute${/^on/.test(name) ? " (event handlers are never allowed)" : ""}`;
    if (name === "style")
        return rules.style(value);
    // Presentation attributes are read as CSS: no escapes or entities that could hide url(), and url() only to #ids.
    if (value.includes("&") || value.includes("\\"))
        return "may not use & or a backslash";
    if (/url\s*\(\s*(?!['"]?#)/i.test(value))
        return "url() may only point at a #reference";
    return undefined;
}
const escAttr = (v) => v.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** "<" in text is written as &lt;: two text runs that a dropped comment kept apart must not join into a tag. */
const escText = (v) => v.replace(/</g, "&lt;");
/**
 * Writes checked tokens back out: lowercase tags, every attribute double-quoted, comments dropped. Attribute values
 * keep their character references, so the browser decodes them exactly as it would have. `text` may rewrite text
 * runs after "<" is escaped (the renderer expands {{icon:…}} there, never inside an attribute).
 */
function serializeFragment(tokens, text = (s) => s) {
    return tokens.map((t) => {
        if (t.type === "text")
            return text(escText(t.text));
        if (t.type === "end")
            return `</${t.name}>`;
        const attrs = t.attrs.map((a) => (a.value === "" ? ` ${a.name}` : ` ${a.name}="${escAttr(a.value)}"`)).join("");
        return `<${t.name}${attrs}${t.selfClosing ? "/" : ""}>`;
    }).join("");
}
/** Parses and checks a fragment; the tokens it returns are safe to serialize. */
function checkFragment(html, rules) {
    const tokens = parseFragment(html);
    checkTokens(tokens, rules);
    return tokens;
}
