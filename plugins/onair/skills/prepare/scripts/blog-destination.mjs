// @ts-check
// Drop one video's approved blog draft into a site repo as an unpublished post, on its own branch.
//
//   node blog-destination.mjs <video folder> --repo <site repo checkout> --posts <posts folder> --example <post file> [--slug <slug>]
//
// The project names these in the `blog` entry of its onair.json. The post copies the example post's file type and
// its `author` and `layout` lines, takes its title, summary and body from publish/blog.md, dates it today and is
// left unpublished (`publish: false`, or `draft: true` when the example uses `draft`). It is committed on a new
// branch `blog/<slug>`; pushing and opening the pull request are the skill's steps, and nothing is ever merged.
// Exit 0 committed, 1 the draft is not approved, has write markers, or the repo is not ready, 2 wrong arguments.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { videoFolder } from "./prepare.mjs";

/** @param {string} s */
export const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** @param {string} s */
const yamlString = (s) => JSON.stringify(s);

/**
 * The post file's text: the example's frontmatter cut to its author and layout lines, with this post's title,
 * description, date and unpublished flag, then the body.
 * @param {string} example @param {{ title: string, summary: string, body: string, date: string }} post
 */
export function postText(example, post) {
  const front = example.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  /** @type {Record<string, string[]>} */
  const keys = {};
  let current = "";
  for (const line of front.split("\n")) {
    const k = line.match(/^([A-Za-z_][\w-]*):/)?.[1];
    if (k) { current = k; keys[k] = [line]; } else if (current) keys[current]?.push(line);
  }
  const dateKey = ["pubDate", "date", "publishDate"].find((k) => k in keys) ?? "pubDate";
  const flag = "draft" in keys && !("publish" in keys) ? "draft: true" : "publish: false";
  const lines = [
    `title: ${yamlString(post.title)}`,
    `description: ${yamlString(post.summary)}`,
    `${dateKey}: ${post.date}`,
    ...["author", "layout"].flatMap((k) => keys[k] ?? []),
    flag,
  ];
  return `---\n${lines.join("\n")}\n---\n\n${post.body.trim()}\n`;
}

/** @param {string} md @returns {{ title: string, summary: string, body: string }} */
export function readBlog(md) {
  /** @type {Record<string, string>} */
  const sec = {};
  for (const p of md.split(/^## /m).slice(1)) { const [h = "", ...rest] = p.split("\n"); sec[h.trim()] = rest.join("\n").trim(); }
  const title = md.match(/^# (.*)$/m)?.[1]?.trim() ?? "";
  const video = (sec.Video ?? "").startsWith("<!--") ? "" : sec.Video ?? "";
  const body = [sec.Post ?? "", video ? `Watch the video: ${video}` : ""].filter(Boolean).join("\n\n").replace(/^### /gm, "## ");
  return { title, summary: sec.Summary ?? "", body };
}

/** @param {string} cwd @param {string[]} args */
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/**
 * @param {string} path @param {{ repo: string, posts: string, example: string, slug?: string, today?: string }} o
 * @returns {{ file: string, branch: string }}
 */
export function dropDraft(path, o) {
  const out = join(videoFolder(path), "publish");
  const copy = existsSync(join(out, "copy.md")) ? readFileSync(join(out, "copy.md"), "utf8") : "";
  if (!/^Approved: \d{4}-\d{2}-\d{2}$/m.test(copy)) throw new Error("The post kit is not approved: approve publish/copy.md first, which also approves blog.md");
  const blogFile = join(out, "blog.md");
  if (!existsSync(blogFile)) throw new Error("No publish/blog.md: run prepare.mjs first");
  const md = readFileSync(blogFile, "utf8").replace(/\r\n/g, "\n");
  // The Video spot stays a marker until the video is posted (SKILL.md): it is left out of the post, every other marker is refused.
  const post = readBlog(md);
  if (`${post.title}\n${post.summary}\n${post.body}`.includes("<!-- write:")) throw new Error("publish/blog.md still has write markers in its title, summary or post");
  if (!post.title) throw new Error("publish/blog.md has no title");
  const repo = resolve(o.repo), example = resolve(repo, o.example);
  if (!existsSync(join(repo, ".git"))) throw new Error(`${repo} is not a git checkout`);
  if (!existsSync(example)) throw new Error(`No example post at ${example}`);
  if (git(repo, "status", "--porcelain")) throw new Error(`${repo} has uncommitted changes: commit or clean them first`);
  const slug = o.slug ?? slugify(post.title), branch = `blog/${slug}`;
  const file = join(repo, o.posts, `${slug}${extname(example)}`);
  if (existsSync(file)) throw new Error(`${file} already exists`);
  git(repo, "checkout", "-b", branch);
  mkdirSync(join(repo, o.posts), { recursive: true });
  writeFileSync(file, postText(readFileSync(example, "utf8").replace(/\r\n/g, "\n"), { ...post, date: o.today ?? new Date().toISOString().slice(0, 10) }));
  git(repo, "add", file);
  git(repo, "commit", "-m", `docs: add draft post "${post.title}"`);
  return { file, branch };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), folder = args[0];
  /** @param {string} name */
  const opt = (name) => { const i = args.indexOf(`--${name}`); return i > 0 ? args[i + 1] : undefined; };
  const repo = opt("repo"), posts = opt("posts"), example = opt("example"), slug = opt("slug");
  if (!folder || folder.startsWith("-") || !repo || !posts || !example) { console.error("usage: blog-destination.mjs <video folder> --repo <checkout> --posts <folder> --example <post file> [--slug <slug>]"); process.exit(2); }
  try {
    const { file, branch } = dropDraft(resolve(folder), { repo, posts, example, ...(slug ? { slug } : {}) });
    console.log(`committed ${file} on branch ${branch}`);
  } catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
}
