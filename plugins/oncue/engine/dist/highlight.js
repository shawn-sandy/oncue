"use strict";
/**
 * A small, dependency-free syntax highlighter for code beats. It splits each line into coloured tokens (keywords,
 * strings, numbers, comments, function names, type names) well enough to read on a slide; it is not a parser.
 * The scenes page and the deck both colour from the same tokens, so the video and the slide agree.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.languageOf = languageOf;
exports.highlight = highlight;
const words = (s) => new Set(s.split(/\s+/).filter(Boolean));
const C_LIKE = {
    line: ["//"], block: ["/*", "*/"],
    keywords: words(`abstract as async await break case catch class const continue debugger declare default delete do else enum export extends
    false finally for from function get if implements import in instanceof interface is keyof let namespace new null of override private protected
    public readonly return satisfies set static super switch this throw true try type typeof undefined var void while with yield
    bool boolean char double float int long short string number unsigned signed struct union sizeof goto inline extern register volatile
    fn impl mut pub use mod crate self Self trait where loop match move ref dyn unsafe go chan defer func map range select package fallthrough
    val var fun when object companion data sealed lateinit open internal guard let func protocol extension init deinit nil
    echo require include namespace`),
};
const HASH = {
    line: ["#"],
    keywords: words(`and as assert async await break class continue def del elif else except False finally for from global if import in is lambda
    None nonlocal not or pass raise return True try while with yield match case begin end do then unless until module require self nil puts
    fi esac done function local export readonly true false null yes no`),
};
const SQL = {
    line: ["--"], block: ["/*", "*/"], caseless: true,
    keywords: words(`select from where and or not insert into values update set delete create table index view drop alter add column primary key
    foreign references join left right inner outer on group by order having limit offset as distinct union all null is in like between case
    when then else end exists returning with default constraint unique`),
};
const MARKUP = { line: [], block: ["<!--", "-->"], keywords: words("") };
const FAMILY_OF = {};
for (const ext of "js mjs cjs jsx ts mts cts tsx java c h cc cpp hpp cs go rs swift kt kts php css scss less dart scala groovy json jsonc".split(" "))
    FAMILY_OF[ext] = C_LIKE;
for (const ext of "py rb sh bash zsh fish yaml yml toml r pl ps1 dockerfile makefile mk conf ini env".split(" "))
    FAMILY_OF[ext] = HASH;
for (const ext of "sql psql".split(" "))
    FAMILY_OF[ext] = SQL;
for (const ext of "html htm xml svg vue astro svelte md mdx".split(" "))
    FAMILY_OF[ext] = MARKUP;
const ALIASES = { javascript: "js", typescript: "ts", python: "py", ruby: "rb", shell: "sh", rust: "rs", golang: "go", kotlin: "kt", csharp: "cs", "c++": "cpp", markdown: "md" };
/** The language for a code beat: its lang, else the file's extension (or its name, for a Dockerfile or Makefile). */
function languageOf(file, lang) {
    const raw = (lang ?? "").trim().toLowerCase();
    if (raw)
        return ALIASES[raw] ?? raw;
    const base = file.split(/[\\/]/).pop()?.toLowerCase() ?? "";
    const ext = base.includes(".") ? base.slice(base.lastIndexOf(".") + 1) : base;
    return ALIASES[ext] ?? ext;
}
const NUM = /^(?:0[xX][\da-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?[a-zA-Z]*)/;
const IDENT = /^[A-Za-z_$][\w$]*/;
/**
 * Tokens for each line, in order. A block comment carries across lines; a string never does (a line ending inside
 * one closes it), which keeps one bad line from colouring the rest of the beat.
 */
function highlight(lines, lang) {
    const fam = FAMILY_OF[lang] ?? C_LIKE;
    let inBlock = false;
    return lines.map((line) => {
        const out = [];
        const push = (text, kind) => {
            if (!text)
                return;
            const last = out[out.length - 1];
            if (last && last.kind === kind)
                last.text += text;
            else
                out.push({ text, kind });
        };
        let i = 0;
        while (i < line.length) {
            const rest = line.slice(i);
            if (inBlock && fam.block) {
                const close = rest.indexOf(fam.block[1]);
                if (close < 0) {
                    push(rest, "com");
                    break;
                }
                push(rest.slice(0, close + fam.block[1].length), "com");
                i += close + fam.block[1].length;
                inBlock = false;
                continue;
            }
            if (fam.block && rest.startsWith(fam.block[0])) {
                inBlock = true;
                continue;
            }
            if (fam.line.some((p) => rest.startsWith(p) && (p !== "#" || i === 0 || /\s/.test(line[i - 1] ?? " ")))) {
                push(rest, "com");
                break;
            }
            const q = rest[0];
            if (q === '"' || q === "'" || q === "`") {
                let j = 1;
                while (j < rest.length && rest[j] !== q)
                    j += rest[j] === "\\" ? 2 : 1;
                push(rest.slice(0, Math.min(j + 1, rest.length)), "str");
                i += Math.min(j + 1, rest.length);
                continue;
            }
            const num = NUM.exec(rest);
            if (num && !/[\w$]/.test(line[i - 1] ?? "")) {
                push(num[0], "num");
                i += num[0].length;
                continue;
            }
            const id = IDENT.exec(rest);
            if (id) {
                const w = id[0], after = rest.slice(w.length);
                const kw = fam.keywords.has(fam.caseless ? w.toLowerCase() : w);
                push(w, kw ? "kw" : /^\s*\(/.test(after) ? "fn" : /^[A-Z][a-z]/.test(w) && fam !== SQL ? "type" : "plain");
                i += w.length;
                continue;
            }
            push(rest[0], "plain");
            i += 1;
        }
        return out;
    });
}
