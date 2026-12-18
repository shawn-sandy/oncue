// @ts-check
// Build the review pages for one video's post kit: publish/review.html from copy.md and publish/blog.html from blog.md.
//
//   node review-page.mjs <video folder>
//
// Each page is one self-contained HTML file with a Copy button on every field, so each platform's text can be
// pasted with one tap on a phone. The review page shows every section of copy.md with its character counts
// against LIMITS; the blog page shows the post to read, with Copy as Markdown, Copy as plain text and a Copy
// button per section. Exit 0 written, 1 no publish/copy.md, 2 wrong arguments.
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LIMITS, checkCopy, copyFields, measure, videoFolder } from "./prepare.mjs";

/** @param {string} s */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Markdown a reader sees as plain text: links keep their address, marks and heading signs go. @param {string} md */
export const plain = (md) => md
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
  .replace(/^#{1,6} /gm, "")
  .replace(/(\*\*|__|`)/g, "")
  .replace(/\n{3,}/g, "\n\n")
  .trim();

/** A small Markdown subset to HTML: headings, lists, paragraphs, links, bold. @param {string} md */
const html = (md) => md.trim().split(/\n{2,}/).map((block) => {
  const inline = (/** @type {string} */ t) => esc(t)
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const h = block.match(/^(#{1,4}) (.*)$/);
  if (h && !block.includes("\n")) return `<h${(h[1] ?? "#").length + 1}>${inline(h[2] ?? "")}</h${(h[1] ?? "#").length + 1}>`;
  if (block.split("\n").every((l) => /^[-*] /.test(l))) return `<ul>${block.split("\n").map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
  return `<p>${inline(block).replace(/\n/g, "<br>")}</p>`;
}).join("\n");

const STYLE = `
:root{--bg:#fafafa;--card:#fff;--ink:#18181b;--muted:#52525b;--rule:#e4e4e7;--accent:#0369a1;--warn:#991b1b;--ok:#166534}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#111113;--card:#1c1c1f;--ink:#f4f4f5;--muted:#a1a1aa;--rule:#2e2e33;--accent:#38bdf8;--warn:#fca5a5;--ok:#86efac}}
:root[data-theme="dark"]{--bg:#111113;--card:#1c1c1f;--ink:#f4f4f5;--muted:#a1a1aa;--rule:#2e2e33;--accent:#38bdf8;--warn:#fca5a5;--ok:#86efac}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:24px 16px 64px}h1{font-size:1.5rem;margin:0 0 4px}.meta{color:var(--muted);margin:0 0 24px}
section{background:var(--card);border:1px solid var(--rule);border-radius:12px;padding:16px;margin:0 0 16px}
h2{font-size:1.125rem;margin:0 0 4px}.for{color:var(--muted);font-size:.875rem;margin:0 0 12px}
.field{border-top:1px solid var(--rule);padding:12px 0 0;margin:12px 0 0}.field:first-of-type{border-top:0;margin-top:0;padding-top:0}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.label{font-weight:600}
.count{font-size:.8125rem;color:var(--muted)}.count.over{color:var(--warn);font-weight:600}
pre{white-space:pre-wrap;word-break:break-word;font:inherit;margin:8px 0 0;padding:12px;background:var(--bg);border-radius:8px}
button{font:inherit;font-size:.875rem;font-weight:600;color:var(--accent);background:transparent;border:1px solid var(--accent);border-radius:6px;padding:8px 14px;min-height:44px;cursor:pointer}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.bar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}
.status{display:inline-block;font-size:.8125rem;font-weight:600;padding:2px 10px;border-radius:999px;border:1px solid currentColor}
.status.yes{color:var(--ok)}.status.no{color:var(--warn)}article h2,article h3{margin:20px 0 8px}article p,article ul{margin:0 0 12px}
a{color:var(--accent)}`;

const SCRIPT = `
function copyText(btn,text){
  var done=function(){var t=btn.textContent;btn.textContent="Copied";setTimeout(function(){btn.textContent=t},1500)};
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){fallback(text);done()})}else{fallback(text);done()}
}
function fallback(text){var a=document.createElement("textarea");a.value=text;a.setAttribute("readonly","");a.style.position="fixed";a.style.opacity="0";document.body.appendChild(a);a.select();try{document.execCommand("copy")}catch(e){}document.body.removeChild(a)}
document.addEventListener("click",function(e){var b=e.target.closest("button[data-copy]");if(!b)return;var src=document.getElementById(b.getAttribute("data-copy"));if(src)copyText(b,src.textContent)});`;

/** @param {string} title @param {string} body */
const page = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>${STYLE}</style></head>
<body><main>${body}</main><script>${SCRIPT}</script></body></html>
`;

let n = 0;
/** A copy button and the hidden text it copies. @param {string} label @param {string} text */
const copyButton = (label, text) => {
  const id = `c${++n}`;
  return `<button type="button" data-copy="${id}">${esc(label)}</button><pre hidden id="${id}">${esc(text)}</pre>`;
};

/** The review page for copy.md. @param {string} md */
export function reviewPage(md) {
  n = 0;
  const fields = copyFields(md), { markers } = checkCopy(md);
  const title = md.match(/^# Post kit: (.*)$/m)?.[1] ?? "Post kit";
  const approved = md.match(/^Approved: (\d{4}-\d{2}-\d{2})$/m)?.[1];
  const sections = Object.entries(fields).map(([name, f]) => {
    const platforms = [...new Set(LIMITS.filter((l) => l.section === name).map((l) => l.platform))];
    const items = Object.entries(f).map(([field, text]) => {
      const limits = LIMITS.filter((l) => l.section === name && l.field === field);
      const counts = limits.map((l) => {
        const size = measure(l, f) ?? 0;
        return `<span class="count${size > l.limit ? " over" : ""}">${l.platform} ${size} / ${l.limit}${l.unit === "tags" ? " hashtags" : l.with ? ` with ${l.with.toLowerCase()}` : ""}</span>`;
      }).join(" ");
      // A pre's textContent keeps the field exactly as written, so the copy button copies what is shown.
      const id = `f${++n}`;
      return `<div class="field"><div class="row"><span class="label">${esc(field)}</span><button type="button" data-copy="${id}">Copy ${esc(field.toLowerCase())}</button></div>${counts ? `<div>${counts}</div>` : ""}<pre id="${id}">${esc(text)}</pre></div>`;
    }).join("");
    const all = Object.entries(f).filter(([k]) => k !== "Title").map(([, t]) => t).join("\n\n");
    return `<section><div class="row"><h2>${esc(name)}</h2>${copyButton("Copy all", all)}</div>${platforms.length ? `<p class="for">For ${esc(platforms.join(", "))}</p>` : ""}${items}</section>`;
  }).join("\n");
  const status = approved ? `<span class="status yes">Approved ${approved}</span>` : `<span class="status no">Not approved yet${markers ? `, ${markers} spot(s) still to write` : ""}</span>`;
  return page(`Post kit: ${title}`, `<h1>${esc(title)}</h1><p class="meta">${status}</p>${sections}`);
}

/** The blog page for blog.md. @param {string} md @param {string | null} copyMd */
export function blogPage(md, copyMd) {
  n = 0;
  const approved = copyMd?.match(/^Approved: (\d{4}-\d{2}-\d{2})$/m)?.[1];
  const parts = md.split(/^## /m), head = parts[0] ?? "";
  const title = head.match(/^# (.*)$/m)?.[1]?.trim() ?? "Blog post";
  /** @type {Record<string, string>} */
  const sec = {};
  for (const p of parts.slice(1)) { const [h = "", ...rest] = p.split("\n"); sec[h.trim()] = rest.join("\n").trim(); }
  // The video spot stays a write marker until the video is posted: leave it off the page until then.
  const summary = sec.Summary ?? "", post = sec.Post ?? "", video = (sec.Video ?? "").startsWith("<!--") ? "" : sec.Video ?? "";
  const markdown = [`# ${title}`, summary, post, video ? `Watch the video: ${video}` : ""].filter(Boolean).join("\n\n");
  const blocks = post.split(/^### /m).filter((b) => b.trim()).map((b, i) => {
    const hasHead = post.trimStart().startsWith("### ") || i > 0;
    const [h = "", ...rest] = b.split("\n");
    const name = hasHead ? h.trim() : "";
    const body = hasHead ? rest.join("\n").trim() : b.trim();
    const text = name ? `### ${name}\n\n${body}` : body;
    return `<div class="field"><div class="row"><span class="label">${esc(name || "Opening")}</span>${copyButton("Copy section", text)}</div>${name ? `<h3>${esc(name)}</h3>` : ""}${html(body)}</div>`;
  }).join("");
  const status = approved ? `<span class="status yes">Approved ${approved}</span>` : `<span class="status no">Not approved yet</span>`;
  return page(title, `<div class="bar">${copyButton("Copy as Markdown", markdown)}${copyButton("Copy as plain text", plain(markdown))}</div>
<article><h1>${esc(title)}</h1><p class="meta">${status}</p>${summary ? `<p><strong>${esc(summary)}</strong></p>` : ""}${blocks}${video ? `<p>Watch the video: ${html(video).replace(/^<p>|<\/p>$/g, "")}</p>` : ""}</article>`);
}

/** @param {string} path @returns {string[]} the pages written */
export function writePages(path) {
  const out = join(videoFolder(path), "publish");
  const copyFile = join(out, "copy.md"), blogFile = join(out, "blog.md");
  if (!existsSync(copyFile)) throw new Error(`No ${copyFile}: run prepare.mjs first`);
  const copyMd = readFileSync(copyFile, "utf8").replace(/\r\n/g, "\n");
  writeFileSync(join(out, "review.html"), reviewPage(copyMd));
  const written = [join(out, "review.html")];
  if (existsSync(blogFile)) { writeFileSync(join(out, "blog.html"), blogPage(readFileSync(blogFile, "utf8").replace(/\r\n/g, "\n"), copyMd)); written.push(join(out, "blog.html")); }
  return written;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rest = process.argv.slice(2);
  if (rest.length !== 1 || rest[0]?.startsWith("-")) { console.error("usage: review-page.mjs <video folder>"); process.exit(2); }
  try { for (const f of writePages(resolve(/** @type {string} */ (rest[0])))) console.log(`wrote ${f}`); }
  catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
}
