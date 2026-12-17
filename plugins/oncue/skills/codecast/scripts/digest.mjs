// @ts-check
/**
 * Reads a pull request with the GitHub CLI and boils it down to a code digest for a Codecast video: the few changes
 * that matter, each as a ready snippet for a code beat, with the review threads that were about it.
 *
 *   node <skills>/codecast/scripts/digest.mjs pr <url | owner/repo#number | number> --folder <video folder> [--repo owner/repo] [--max 5] [--lines 8]
 *   node <skills>/codecast/scripts/digest.mjs digest --folder <video folder> [--max 5] [--lines 8]
 *
 * pr fetches the pull request into <folder>/pr.json, <folder>/pr.diff and <folder>/review.json (so later steps never
 * fetch again), then writes <folder>/code-digest.json. digest rebuilds code-digest.json from those saved files.
 *
 * What it guarantees, so the skill does not have to:
 * - Bot reviews and comments (CodeRabbit, Dependabot, CI bots) are left out: their nitpicks never become plot points.
 * - People appear as initials only, never a login, name or avatar.
 * - Anything that looks like a secret (a private key, a cloud or API token, a password in code, a URL with a
 *   password) is masked in every snippet and comment, and listed in `secrets` so the developer can fix the repo.
 * - Lock files, generated and minified files and snapshots are skipped, and say why.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @typedef {{ op: "add" | "del" | "ctx"; text: string; oldN?: number; newN?: number }} DiffLine
 * @typedef {{ header: string; oldStart: number; newStart: number; lines: DiffLine[] }} Hunk
 * @typedef {{ path: string; oldPath: string; status: "added" | "deleted" | "renamed" | "modified"; binary: boolean; hunks: Hunk[] }} DiffFile
 * @typedef {{ text: string; op?: "add" | "del"; n?: number }} CodeLine
 * @typedef {{ initials: string; text: string }} Said
 * @typedef {{ line?: number; comments: Said[] }} Thread
 * @typedef {{ id: string; file: string; lang: string; lines: { from: number; to: number }; added: number; removed: number;
 *   code: CodeLine[]; truncated: boolean; longLines: number; threads: Thread[]; score: number }} Change
 * @typedef {{ file: string; line?: number; kind: string }} Secret
 */

/** Logins and suffixes of review bots, whose comments never reach the video. */
const BOTS = /\[bot\]$|^(coderabbitai|dependabot|github-actions|codecov|codecov-commenter|sonarcloud|sonarqubecloud|vercel|netlify|renovate|copilot|copilot-pull-request-reviewer|gemini-code-assist|sourcery-ai|deepsource-io|snyk-bot|changeset-bot|socket-security)$/i;
/** True when a comment's author is a bot. @param {{ login?: string; type?: string; is_bot?: boolean } | null | undefined} who */
export function isBot(who) {
  if (!who) return true;
  return who.type === "Bot" || who.is_bot === true || BOTS.test(who.login ?? "");
}

/** Up to two letters for a person, from their login's parts ("shawn-sandy" → SS, "octocat" → OC). @param {string} login */
export function initials(login) {
  const parts = login.replace(/\[bot\]$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").split(/[\s._-]+/).filter((p) => /[A-Za-z0-9]/.test(p));
  const out = parts.length >= 2 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2);
  return out.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "X";
}

/** Files a video never shows: lock files, generated and minified output, snapshots. @param {string} path */
export function skipReason(path) {
  const base = path.split("/").pop() ?? path;
  if (/^(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|Gemfile\.lock|poetry\.lock|composer\.lock|go\.sum|uv\.lock)$/.test(base)) return "lock file";
  if (/\.min\.(js|css)$|\.map$/.test(base)) return "minified or source map";
  if (/\.snap$|__snapshots__\//.test(path)) return "snapshot";
  if (/(^|\/)(dist|build|out|vendor|node_modules|\.next|coverage)\//.test(path)) return "generated or vendored";
  return null;
}

/** Secret shapes, most specific first. Each match is masked; `keep` leaves its leading group (a key name) in place. */
const SECRETS = /** @type {{ kind: string; re: RegExp; keep?: boolean }[]} */ ([
  { kind: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----|$)/g },
  { kind: "GitHub token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/g },
  { kind: "AWS access key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { kind: "Slack token", re: /\b(?:xox[abposr]|xapp)-[A-Za-z0-9-]{10,}\b/g },
  { kind: "GitLab token", re: /\bglpat-[A-Za-z0-9_-]{20,}/g },
  { kind: "Hugging Face token", re: /\bhf_[A-Za-z0-9]{30,}\b/g },
  { kind: "Stripe key", re: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { kind: "Google API key", re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { kind: "OpenAI-style key", re: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b/g },
  { kind: "npm token", re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { kind: "SendGrid key", re: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/g },
  { kind: "bearer token", re: /(\bBearer\s+)(?!\$\{|<)[A-Za-z0-9._~+/=-]{12,}/g, keep: true },
  { kind: "JSON web token", re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { kind: "password in a URL", re: /(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@"']+:)[^\s@"']{3,}(?=@)/gi, keep: true },
  // Quoted: a value of 8 characters or more, with at most three spaces and then a digit, so a sentence is not a secret. Unquoted (.env, YAML, shell): only a value with both letters and digits,
  // so `token = someVariable` or `password: getPassword()` in code is left alone.
  { kind: "credential in code", re: /(\b[\w.-]*(?:password|passwd|secret|api[_-]?key|access[_-]?key|auth[_-]?token|token|private[_-]?key)["'`]?\s*[:=]\s*["'`])(?!\$\{|<|process\.env|os\.environ)(?:[^"'`\s]{8,}|(?=[^"'`\n]{8})(?=[^"'`\n]*\d)[^"'`\s]+(?: [^"'`\s]+){1,3})(?=["'`])/gi, keep: true },
  { kind: "credential in config", re: /(\b[\w.-]*(?:password|passwd|secret|api[_-]?key|access[_-]?key|auth[_-]?token|token|private[_-]?key)\s*[:=]\s*)(?![$<"'`])(?=[A-Za-z0-9_\-+/=.]*\d)(?=[A-Za-z0-9_\-+/=.]*[A-Za-z])[A-Za-z0-9_\-+/=.]{8,}(?![\w(])/gi, keep: true },
]);
export const MASK = "••••••";

/** In a .env, YAML or similar config file, any value after a credential-named key is a secret, letters only or not. */
const CONFIG_FILE = /(^|\/)\.env(\.[\w.-]+)?$|\.(ya?ml|ini|properties|toml|conf|cfg)$/i;
const CONFIG_KEY = String.raw`\b[\w.-]*(?:password|passwd|secret|api[_-]?key|access[_-]?key|auth[_-]?token|token|private[_-]?key)\s*[:=]\s*`;
const CONFIG_VALUES = [
  { kind: "credential in config", re: new RegExp(`(${CONFIG_KEY})(?![$<{"'\`])\\S{8,}`, "gi"), keep: true },
  { kind: "credential in config", re: new RegExp(`(${CONFIG_KEY}["'])(?![$<{])[^"'\\n]{8,}(?=["'])`, "gi"), keep: true },
];

/** Masks anything that looks like a secret; `file` names the file the text comes from, when it does.
 * @param {string} text @param {string} [file] @returns {{ text: string; kinds: string[] }} */
export function redact(text, file = "") {
  /** @type {string[]} */
  const kinds = [];
  let out = text;
  for (const { kind, re, keep } of CONFIG_FILE.test(file) ? [...SECRETS, ...CONFIG_VALUES] : SECRETS) {
    out = out.replace(re, (m, lead) => { kinds.push(kind); return keep && typeof lead === "string" ? `${lead}${MASK}` : MASK; });
  }
  return { text: out, kinds };
}

/** @logins in prose as initials; an email address or an @scope/package is left alone. @param {string} text */
export const unmention = (text) => text.replace(/(^|[^\w@.\/])@([A-Za-z0-9][A-Za-z0-9_-]*)(?![A-Za-z0-9_\/@-])/g, (_, lead, login) => `${lead}${initials(login)}`);

/** A comment's text without a tool's sign-off footer ("---" then "Generated by …"). @param {unknown} body */
export const clean = (body) => String(body ?? "").replace(/\n+\s*---+\s*\n+\s*_?(?:generated|posted|sent) (?:by|with|from)[\s\S]*$/i, "").trim();

/** A path as git quotes it, with C-style escapes (octal bytes, \\t, \\", \\\\) decoded as UTF-8. @param {string} q */
export function unquote(q) {
  if (!q.includes("\\")) return q;
  /** @type {number[]} */
  const bytes = [];
  const named = /** @type {Record<string, number>} */ ({ n: 10, t: 9, r: 13, '"': 34, "\\": 92, a: 7, b: 8, f: 12, v: 11 });
  for (let i = 0; i < q.length; i++) {
    const ch = q[i] ?? "";
    if (ch !== "\\") { bytes.push(...Buffer.from(ch, "utf8")); continue; }
    const oct = /^[0-7]{3}/.exec(q.slice(i + 1));
    if (oct) { bytes.push(parseInt(oct[0], 8)); i += 3; continue; }
    const next = q[i + 1] ?? "";
    bytes.push(named[next] ?? next.charCodeAt(0)); i += 1;
  }
  return Buffer.from(bytes).toString("utf8");
}

/** Parses a unified diff (as `gh pr diff` or `git diff` prints it). @param {string} diff @returns {DiffFile[]} */
export function parseDiff(diff) {
  /** @type {DiffFile[]} */
  const files = [];
  /** @type {DiffFile | undefined} */
  let f;
  /** @type {Hunk | undefined} */
  let h;
  let oldN = 0, newN = 0;
  const rows = diff.split("\n");
  if (rows[rows.length - 1] === "") rows.pop(); // the final newline is not a blank context line
  for (const raw of rows) {
    const line = raw.replace(/\r$/, "");
    if (line.startsWith("diff --git ")) {
      // Git quotes a path with spaces or non-ASCII characters ("a/caf\303\251.js"); either form gives both paths.
      const head = /^diff --git (?:"a\/((?:[^"\\]|\\.)*)"|a\/(.+?)) (?:"b\/((?:[^"\\]|\\.)*)"|b\/(.+))$/.exec(line);
      const oldPath = head ? (head[1] !== undefined ? unquote(head[1]) : head[2] ?? "") : "";
      const path = head ? (head[3] !== undefined ? unquote(head[3]) : head[4] ?? "") : "";
      f = { path, oldPath, status: "modified", binary: false, hunks: [] }; files.push(f); h = undefined; continue;
    }
    if (!f) continue;
    if (!h) {
      if (line.startsWith("new file mode")) f.status = "added";
      else if (line.startsWith("deleted file mode")) f.status = "deleted";
      else if (line.startsWith("rename from")) f.status = "renamed";
      else if (/^Binary files /.test(line) || line.startsWith("GIT binary patch")) f.binary = true;
      else if (line.startsWith("+++ ") && line !== "+++ /dev/null") f.path = unquote(line.slice(4).replace(/^"(.*)"$/, "$1")).replace(/^b\//, "");
    }
    const hm = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(line);
    if (hm) { oldN = Number(hm[1]); newN = Number(hm[2]); h = { header: hm[3].trim(), oldStart: oldN, newStart: newN, lines: [] }; f.hunks.push(h); continue; }
    if (!h) continue;
    if (line.startsWith("\\")) continue; // "\ No newline at end of file"
    if (line.startsWith("+")) h.lines.push({ op: "add", text: line.slice(1), newN: newN++ });
    else if (line.startsWith("-")) h.lines.push({ op: "del", text: line.slice(1), oldN: oldN++ });
    else if (line.startsWith(" ") || line === "") h.lines.push({ op: "ctx", text: line.slice(1), oldN: oldN++, newN: newN++ });
  }
  return files;
}

/** The code beat's language name for a path (its extension). @param {string} path */
const langOf = (path) => { const b = path.split("/").pop() ?? path; return b.includes(".") ? b.slice(b.lastIndexOf(".") + 1).toLowerCase() : b.toLowerCase(); };

/** Roughly how many characters fit on a code line in a portrait Short (the engine cuts longer lines). */
export const PORTRAIT_COLS = 42;

/**
 * Splits each hunk into change blocks: a run of removed and added lines (short unchanged gaps of up to two lines
 * stay inside one block), with up to two lines of context either side, cut to `maxLines`.
 * @param {DiffFile} file @param {number} maxLines @returns {Omit<Change, "id" | "threads" | "score">[]}
 */
export function blocks(file, maxLines) {
  /** @type {Omit<Change, "id" | "threads" | "score">[]} */
  const out = [];
  for (const h of file.hunks) {
    const L = h.lines;
    let i = 0;
    while (i < L.length) {
      if (L[i].op === "ctx") { i++; continue; }
      let j = i;
      // Extend through changes, and through gaps of at most two context lines followed by more changes.
      while (j < L.length) {
        if (L[j].op !== "ctx") { j++; continue; }
        let k = j;
        while (k < L.length && L[k].op === "ctx") k++;
        if (k < L.length && k - j <= 2) { j = k; continue; }
        break;
      }
      const from = Math.max(0, i - 2), to = Math.min(L.length, j + 2);
      let picked = L.slice(from, to);
      const changed = picked.filter((l) => l.op !== "ctx").length;
      let truncated = false;
      if (picked.length > maxLines) {
        // Keep the lead-in context and the first changed lines; the rest is the story's to summarise.
        picked = picked.slice(0, maxLines);
        truncated = true;
      }
      const code = picked.map((l) => {
        /** @type {CodeLine} */
        const c = { text: l.text.replace(/\t/g, "  ").replace(/\s+$/, "") };
        if (l.op !== "ctx") c.op = l.op;
        // One gutter: lines in the new file keep their number; a removed line has none there, so it shows none.
        if (l.op !== "del" && l.newN !== undefined) c.n = l.newN;
        return c;
      });
      // The range is in the new file's numbers, as review comments are: a removed line sits where the next kept one does.
      const nums = L.slice(i, j).flatMap((l) => (l.newN !== undefined ? [l.newN] : []));
      const anchor = L.slice(j).find((l) => l.newN !== undefined)?.newN ?? L.slice(0, i).reverse().find((l) => l.newN !== undefined)?.newN ?? h.newStart;
      const range = nums.length ? { from: Math.min(...nums), to: Math.max(...nums) } : { from: anchor, to: anchor };
      out.push({
        file: file.path, lang: langOf(file.path), lines: range,
        added: L.slice(i, j).filter((l) => l.op === "add").length, removed: L.slice(i, j).filter((l) => l.op === "del").length,
        code, truncated: truncated || changed > picked.filter((l) => l.op !== "ctx").length, longLines: code.filter((l) => l.text.length > PORTRAIT_COLS).length,
      });
      i = j;
    }
  }
  return out;
}

/**
 * Inline review comments grouped into threads, bots left out, people as initials.
 * @param {any[]} comments the REST API's pull request review comments
 * @returns {{ path: string; line?: number; comments: Said[] }[]}
 */
export function threads(comments) {
  /** @type {Map<number, { path: string; line?: number; comments: Said[] }>} */
  const byRoot = new Map();
  // A thread a bot started is a bot's thread, people's replies included: its nitpick is not the story.
  const botRoots = new Set(comments.filter((c) => !c.in_reply_to_id && isBot(c.user)).map((c) => c.id));
  for (const c of [...comments].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) {
    if (isBot(c.user)) continue;
    const root = c.in_reply_to_id ?? c.id;
    if (botRoots.has(root)) continue;
    const said = { initials: initials(c.user?.login ?? "?"), text: clean(c.body) };
    if (!said.text) continue;
    const t = byRoot.get(root);
    // A comment on the left (removed) side numbers the old file, so it cannot be matched to new-file ranges.
    const line = c.side === "LEFT" ? undefined : c.line ?? c.original_line;
    if (t) t.comments.push(said);
    else byRoot.set(root, { path: c.path, ...(line ? { line } : {}), comments: [said] });
  }
  return [...byRoot.values()];
}

/**
 * The digest: the PR's why, its few changes that matter (each a snippet ready for a code beat, with the review
 * threads about it), the general discussion, the commits that answered the review, and any secrets found.
 * @param {{ pr: any; diff: string; review: any[]; max?: number; maxLines?: number }} input
 */
export function buildDigest({ pr, diff, review, max = 5, maxLines = 8 }) {
  /** @type {Secret[]} */
  const secrets = [];
  /** @type {{ file: string; reason: string }[]} */
  const skipped = [];
  const files = parseDiff(diff);
  /** Prose as shown: secrets masked and recorded from the raw text, @logins as initials.
   * @param {string} text @param {string} file @param {number} [line] */
  const scrub = (text, file, line) => {
    const r = redact(text);
    for (const kind of r.kinds) secrets.push({ file, ...(line ? { line } : {}), kind });
    return unmention(r.text);
  };
  // A private key spans lines and redact() sees one line at a time, so mask every line from BEGIN to END here first.
  for (const f of files) {
    let inKey = false;
    for (const h of f.hunks) for (const l of h.lines) {
      const begins = /-----BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-----/.test(l.text);
      if (begins || inKey) {
        if (begins) secrets.push({ file: f.path, ...(l.newN ?? l.oldN ? { line: l.newN ?? l.oldN } : {}), kind: "private key" });
        inKey = !/-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----/.test(l.text);
        l.text = l.text.replace(/\S+/g, MASK).replace(new RegExp(`${MASK}(\\s+${MASK})+`, "g"), MASK);
      }
    }
  }
  /** @type {Change[]} */
  let changes = [];
  for (const f of files) {
    const why = f.binary ? "binary" : f.status === "deleted" ? "deleted file" : skipReason(f.path);
    if (why) { skipped.push({ file: f.path, reason: why }); continue; }
    for (const b of blocks(f, maxLines)) changes.push({ ...b, id: "", threads: [], score: 0 });
  }
  // Secrets: scan every line in every file, shown or not, so the developer hears about all of them.
  for (const f of files) for (const h of f.hunks) for (const l of h.lines) {
    for (const kind of redact(l.text, f.path).kinds) secrets.push({ file: f.path, ...(l.newN ?? l.oldN ? { line: l.newN ?? l.oldN } : {}), kind });
  }
  for (const c of changes) c.code = c.code.map((l) => ({ ...l, text: redact(l.text, c.file).text }));
  // Threads attach to the change whose lines they sit on (or near: a comment on the line after a block still is about it).
  const ts = threads(review);
  /** @type {Said[][]} */
  const loose = [];
  for (const t of ts) {
    const said = t.comments.map((s) => ({ initials: s.initials, text: scrub(s.text, t.path, t.line) }));
    const home = changes.find((c) => c.file === t.path && t.line !== undefined && t.line >= c.lines.from - 3 && t.line <= c.lines.to + 3);
    if (home) home.threads.push({ ...(t.line !== undefined ? { line: t.line } : {}), comments: said }); else loose.push(said);
  }
  // Score: size of the change, with review discussion weighing most. Tests, prose (a changelog, a README) and a bare
  // version bump count for less than the code itself: they rarely carry the story.
  for (const c of changes) {
    const test = /(^|\/)(test|tests|__tests__|spec)\/|\.(test|spec)\.[a-z]+$/i.test(c.file);
    const prose = /\.(md|mdx|txt|rst|adoc)$/i.test(c.file);
    const bump = c.code.filter((l) => l.op).every((l) => /^\s*"?version"?\s*[:=]/.test(l.text));
    c.score = Math.min(12, c.added + c.removed) + 10 * c.threads.length + (test ? -4 : 0) + (prose ? -5 : 0) + (bump ? -8 : 0) + (c.longLines > c.code.length / 2 ? -2 : 0);
  }
  const order = new Map(changes.map((c, i) => [c, i]));
  const total = changes.length;
  changes = [...changes].sort((a, b) => b.score - a.score).slice(0, max).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  changes.forEach((c, i) => { c.id = `c${i + 1}`; });

  const said = (/** @type {any} */ x) => ({ initials: initials(x.author?.login ?? x.user?.login ?? "?"), text: scrub(clean(x.body), "(pull request text)") });
  const human = (/** @type {any} */ x) => !isBot(x.author ?? x.user) && clean(x.body);
  const discussion = [...(pr.reviews ?? []).filter(human).map((/** @type {any} */ r) => ({ ...said(r), state: r.state })), ...(pr.comments ?? []).filter(human).map(said), ...loose.flat()];
  const firstReview = (pr.reviews ?? []).filter((/** @type {any} */ r) => !isBot(r.author)).map((/** @type {any} */ r) => r.submittedAt).filter(Boolean).sort()[0];
  const followUps = firstReview ? (pr.commits ?? []).filter((/** @type {any} */ c) => (c.committedDate ?? c.authoredDate ?? "") > firstReview).map((/** @type {any} */ c) => ({ sha: String(c.oid ?? "").slice(0, 7), message: scrub(String(c.messageHeadline ?? ""), "(commit message)") })) : [];
  const checks = (pr.statusCheckRollup ?? []).reduce((/** @type {Record<string, number>} */ n, /** @type {any} */ c) => { const k = String(c.conclusion ?? c.state ?? "pending").toLowerCase(); n[k] = (n[k] ?? 0) + 1; return n; }, {});
  return {
    digest: 1,
    source: { type: "pr", repo: pr.repo ?? "", number: pr.number, url: pr.url, title: scrub(String(pr.title ?? ""), "(pull request text)"), author: initials(pr.author?.login ?? "?"),
      base: pr.baseRefName, state: pr.state, merged: Boolean(pr.mergedAt) },
    why: scrub(String(pr.body ?? "").trim(), "(pull request text)").slice(0, 2000),
    stats: { files: files.length, additions: pr.additions ?? null, deletions: pr.deletions ?? null, changeBlocks: total },
    changes, discussion, followUps, checks, skipped, secrets,
  };
}

/** owner/repo and number from a URL, "owner/repo#12", or a number with --repo. @param {string} ref @param {string | undefined} repo */
export function parseRef(ref, repo) {
  const url = /github\.com\/([^/\s]+\/[^/\s]+)\/pull\/(\d+)/.exec(ref);
  if (url) return { repo: url[1], number: Number(url[2]) };
  const short = /^([\w.-]+\/[\w.-]+)#(\d+)$/.exec(ref);
  if (short) return { repo: short[1], number: Number(short[2]) };
  if (/^\d+$/.test(ref)) return { repo: repo ?? "", number: Number(ref) };
  throw new Error(`Cannot read "${ref}" as a pull request: give its URL, owner/repo#number, or a number with --repo owner/repo.`);
}

/** Runs gh and returns stdout, or throws a message that says what to fix. @param {string[]} args */
function gh(args) {
  const r = spawnSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error("The GitHub CLI (gh) is not installed or not on PATH. Install it from https://cli.github.com and sign in with `gh auth login`.");
  if (r.status !== 0) {
    const msg = (r.stderr || r.stdout).trim();
    if (/auth|login|401|403/i.test(msg)) throw new Error(`gh could not read the pull request: ${msg}\nSign in with \`gh auth login\`, with access to the repository.`);
    throw new Error(`gh ${args.slice(0, 3).join(" ")} failed: ${msg}`);
  }
  return r.stdout;
}

/** All pages of a REST list, as one array. @param {string} path */
const list = (path) => /** @type {any[]} */ (JSON.parse(gh(["api", path, "--paginate", "--slurp"])).flat());

/**
 * The pull request in the shape buildDigest reads, from the REST API only (it works with fine-grained tokens and
 * GitHub Enterprise, and needs no GraphQL).
 * @param {any} pull @param {any[]} reviews @param {any[]} comments @param {any[]} commits @param {any[]} checks @param {string} repo
 */
export function fromRest(pull, reviews, comments, commits, checks, repo) {
  const who = (/** @type {any} */ u) => ({ login: u?.login ?? "?", type: u?.type ?? "User" });
  return {
    repo, number: pull.number, url: pull.html_url, title: pull.title, body: pull.body ?? "", author: who(pull.user),
    state: pull.merged_at ? "MERGED" : String(pull.state ?? "").toUpperCase(), mergedAt: pull.merged_at ?? null,
    baseRefName: pull.base?.ref, headRefName: pull.head?.ref, additions: pull.additions, deletions: pull.deletions, changedFiles: pull.changed_files,
    reviews: reviews.map((r) => ({ author: who(r.user), body: r.body ?? "", state: r.state, submittedAt: r.submitted_at })),
    comments: comments.map((c) => ({ author: who(c.user), body: c.body ?? "" })),
    commits: commits.map((c) => ({ oid: c.sha, messageHeadline: String(c.commit?.message ?? "").split("\n")[0], committedDate: c.commit?.committer?.date ?? c.commit?.author?.date })),
    statusCheckRollup: checks.map((c) => ({ conclusion: c.conclusion ?? c.status })),
  };
}

/** owner/repo of the folder's origin remote, for a bare pull request number. */
function originRepo() {
  const r = spawnSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" });
  const m = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\s*$/.exec(r.stdout ?? "");
  if (!m) throw new Error("Pass --repo owner/repo (or the pull request's URL): this folder has no GitHub origin remote.");
  return m[1];
}

/** @param {string[]} argv */
function main(argv) {
  const [cmd, ...rest] = argv;
  /** @type {Record<string, string>} */
  const opt = {};
  const pos = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a.startsWith("--")) opt[a.slice(2)] = rest[++i] ?? ""; else pos.push(a);
  }
  if (!opt.folder) throw new Error("Pass --folder <video folder>, the folder that holds (or will hold) short.json.");
  const folder = resolve(opt.folder);
  mkdirSync(folder, { recursive: true });
  const max = Number(opt.max ?? 5), maxLines = Number(opt.lines ?? 8);
  if (!Number.isInteger(max) || max < 1) throw new Error(`--max must be a whole number, 1 or more (got "${opt.max}").`);
  if (!Number.isInteger(maxLines) || maxLines < 3 || maxLines > 16) throw new Error(`--lines must be a whole number from 3 to 16 (got "${opt.lines}").`);
  if (cmd === "pr") {
    if (!pos[0]) throw new Error("Pass the pull request: its URL, owner/repo#number, or a number with --repo owner/repo.");
    const ref = parseRef(pos[0], opt.repo), repo = ref.repo || originRepo(), number = ref.number;
    const base = `repos/${repo}/pulls/${number}`;
    const pull = JSON.parse(gh(["api", base]));
    let diff = "";
    try { diff = gh(["api", base, "-H", "Accept: application/vnd.github.diff"]); } catch (e) {
      // GitHub will not serve a diff for a very large pull request (over 300 files or 20,000 lines).
      if (/\b(406|422)\b|too large|too_large/i.test(String(e))) throw new Error(`GitHub will not send the diff of ${repo}#${number}: the pull request is too large (over 300 files or 20,000 lines). Pick a smaller pull request, or one part of it.`);
      throw e;
    }
    const review = list(`${base}/comments`);
    // Check runs are a nicety: a token without checks access still gets a digest.
    let checks = /** @type {any[]} */ ([]);
    try { checks = JSON.parse(gh(["api", `repos/${repo}/commits/${pull.head?.sha}/check-runs`])).check_runs ?? []; } catch { /* no checks access */ }
    const pr = fromRest(pull, list(`${base}/reviews`), list(`repos/${repo}/issues/${number}/comments`), list(`${base}/commits`), checks, repo);
    writeFileSync(join(folder, "pr.json"), JSON.stringify(pr, null, 2));
    writeFileSync(join(folder, "pr.diff"), diff);
    writeFileSync(join(folder, "review.json"), JSON.stringify(review, null, 2));
  } else if (cmd !== "digest") throw new Error("Commands: pr <ref> --folder <folder>, or digest --folder <folder>.");
  for (const f of ["pr.json", "pr.diff", "review.json"]) if (!existsSync(join(folder, f))) throw new Error(`${join(folder, f)} is missing; run the pr command first.`);
  const digest = buildDigest({
    pr: JSON.parse(readFileSync(join(folder, "pr.json"), "utf8")), diff: readFileSync(join(folder, "pr.diff"), "utf8"),
    review: JSON.parse(readFileSync(join(folder, "review.json"), "utf8")), max, maxLines,
  });
  writeFileSync(join(folder, "code-digest.json"), JSON.stringify(digest, null, 2));
  const s = digest.source;
  console.log(`${s.repo}#${s.number} "${s.title}": ${digest.changes.length} of ${digest.stats.changeBlocks} changes kept, ${digest.changes.reduce((n, c) => n + c.threads.length, 0)} review threads on them, ${digest.discussion.length} other comments, ${digest.followUps.length} commits after the first review.`);
  if (digest.skipped.length) console.log(`Skipped: ${digest.skipped.map((x) => `${x.file} (${x.reason})`).join(", ")}`);
  if (digest.secrets.length) console.error(`WARNING: ${digest.secrets.length} possible secret(s) in this pull request, masked in the digest: ${digest.secrets.map((x) => `${x.kind} in ${x.file}${x.line ? `:${x.line}` : ""}`).join("; ")}. Tell the developer: a secret in a repository should be removed and rotated.`);
  console.log(`Wrote ${join(folder, "code-digest.json")}`);
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); }
}
