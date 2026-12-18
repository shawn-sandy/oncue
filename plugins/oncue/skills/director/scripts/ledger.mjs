#!/usr/bin/env node
// @ts-check
// The director's money and decision log. A script, not prose, decides whether a paid call may run.
//
//   node ledger.mjs init   <video folder> [--ceiling 2000]
//   node ledger.mjs may    <video folder> <id> <kind> <estimate>   exit 0 allowed, 3 refused
//   node ledger.mjs charge <video folder> <id> <credits>            the charge the tool reported
//   node ledger.mjs decide <video folder> <entry.json>              append one fork to decisions.md and rebuild build/decisions.html
//   node ledger.mjs raise  <video folder> <new ceiling>             only when the person says so
//   node ledger.mjs status <video folder>
//
// budget.json holds the ceiling, the floors and every call. A call is budgeted at the larger of its
// estimate and its kind's floor, plus a 20 percent margin, and is allowed only if that fits under the
// ceiling after what is spent and what is already reserved. The ceiling is a planning limit: the
// provider can still charge more, and a charge that lands over it stops every later call.
import { appendFileSync, existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { writePage } from "../../story/scripts/page.mjs";

export const DEFAULT_CEILING = 2000;
export const MARGIN = 0.2;
/** Minimum budget per kind, from real charges: the 007 run's transcript was estimated at 31 and charged 510. */
export const FLOORS = Object.freeze({ speech: 832, transcript: 510, image: 130, sfx: 0, music: 0, other: 0 });

/**
 * @typedef {{ id: string, kind: string, estimate: number, budgeted: number, charged: number | null, at: string }} Call
 * @typedef {{ ceiling: number, margin: number, floors: Record<string, number>, calls: Call[], spent: number, stopped: boolean }} Book
 * @typedef {{ ok: boolean, budgeted: number, left: number, reason: string }} Answer
 * @typedef {{ fork: string, options: string[], pick: string, reason: string, cost?: number, redo?: string, note?: string }} Decision
 */

/** @param {string} dir */
const bookPath = (dir) => join(dir, "budget.json");

/** @param {string} dir @returns {Book} */
function load(dir) {
  const file = bookPath(dir);
  if (!existsSync(file)) throw new Error(`No budget.json in ${dir}: run init first`);
  return /** @type {Book} */ (JSON.parse(readFileSync(file, "utf8")));
}

/** @param {string} dir @param {Book} book */
function save(dir, book) { writeFileSync(bookPath(dir), `${JSON.stringify(book, null, 2)}\n`); }

/** Credits spent plus budgets reserved for calls not yet charged. @param {Book} book */
const committed = (book) => book.spent + book.calls.filter((c) => c.charged === null).reduce((s, c) => s + c.budgeted, 0);

/** @param {number} n @param {string} what */
function credits(n, what) {
  if (!Number.isFinite(n) || n < 0) throw new Error(`${what} must be a number of credits, 0 or more`);
  return n;
}

/** Start a ledger, or return the one already there so a resumed run keeps its spend.
 * @param {string} dir @param {{ ceiling?: number }} [opts] @returns {Book} */
export function init(dir, opts = {}) {
  if (existsSync(bookPath(dir))) return load(dir);
  const book = { ceiling: credits(opts.ceiling ?? DEFAULT_CEILING, "ceiling"), margin: MARGIN, floors: { ...FLOORS }, calls: [], spent: 0, stopped: false };
  save(dir, book);
  return book;
}

/** May a paid call run? Allowing it reserves its budget.
 * @param {string} dir @param {{ id: string, kind: string, estimate: number }} call @returns {Answer} */
export function may(dir, { id, kind, estimate }) {
  const book = load(dir);
  credits(estimate, "estimate");
  const budgeted = Math.ceil(Math.max(estimate, book.floors[kind] ?? 0) * (1 + book.margin));
  const left = Math.max(0, book.ceiling - committed(book));
  if (book.stopped) return { ok: false, budgeted, left: 0, reason: `refuse: spend is over the ceiling by ${book.spent - book.ceiling}; no more paid calls` };
  if (book.calls.some((c) => c.id === id)) return { ok: false, budgeted, left, reason: `refuse: ${id} was already bought; never repeat a generation` };
  if (budgeted > left) return { ok: false, budgeted, left, reason: `refuse: ${id} is budgeted at ${budgeted} and only ${left} left` };
  book.calls.push({ id, kind, estimate, budgeted, charged: null, at: new Date().toISOString() });
  save(dir, book);
  return { ok: true, budgeted, left: left - budgeted, reason: `allow: ${id} budgeted at ${budgeted}, ${left - budgeted} left after it` };
}

/** Record what the tool reported charging. Raises the kind's floor when the charge beat it.
 * @param {string} dir @param {{ id: string, credits: number }} c
 * @returns {{ spent: number, left: number, over: number, stopped: boolean }} */
export function charge(dir, { id, credits: amount }) {
  const book = load(dir);
  credits(amount, "charge");
  const call = book.calls.find((c) => c.id === id);
  if (!call) throw new Error(`${id} was never allowed: call may before buying`);
  if (call.charged !== null) throw new Error(`${id} is already charged`);
  call.charged = amount;
  book.spent += amount;
  book.floors[call.kind] = Math.max(book.floors[call.kind] ?? 0, amount);
  const over = Math.max(0, book.spent - book.ceiling);
  if (over > 0) book.stopped = true;
  save(dir, book);
  return { spent: book.spent, left: Math.max(0, book.ceiling - committed(book)), over, stopped: book.stopped };
}

/** Raise the ceiling of an existing ledger, keeping every charge and reservation. Only the person may
 * authorize this. A stopped run resumes only when the new ceiling covers what is already spent; refused
 * calls were never recorded, so they are judged afresh against the new ceiling.
 * @param {string} dir @param {{ ceiling: number }} c @returns {{ ceiling: number, spent: number, left: number, stopped: boolean }} */
export function raise(dir, { ceiling }) {
  const book = load(dir);
  credits(ceiling, "ceiling");
  if (ceiling <= book.ceiling) throw new Error(`the new ceiling must be above ${book.ceiling}; a ceiling is never lowered`);
  book.ceiling = ceiling;
  book.stopped = book.spent > ceiling;
  save(dir, book);
  return { ceiling, spent: book.spent, left: Math.max(0, ceiling - committed(book)), stopped: book.stopped };
}

/** One line per field, so a person can read it and the record skill can show it. Rebuilds the
 * decisions page from it, so the page and decisions.md never differ. @param {string} dir @param {Decision} d
 * @returns {string | null} the page's path, or null when the page could not be rebuilt (the entry is saved; never decide again) */
export function decide(dir, d) {
  if (!d.fork || !Array.isArray(d.options) || !d.pick || !d.reason) throw new Error("a decision needs fork, options, pick and reason");
  const file = join(dir, "decisions.md");
  /** @param {string} s */
  const one = (s) => String(s).replace(/\s*\n\s*/g, " ").trim();
  const head = existsSync(file) ? "" : "# Decisions\n\nEvery creative choice the director made, in order. Say the Redo line to change one pick.\n";
  const body = [
    `\n## ${one(d.fork)}\n`,
    `- Options: ${d.options.map(one).join("; ")}`,
    `- Pick: ${one(d.pick)}`,
    `- Reason: ${one(d.reason)}`,
    `- Cost: ${d.cost ? `${d.cost} credits` : "free"}`,
    ...(d.note ? [`- Note: ${one(d.note)}`] : []),
    ...(d.redo ? [`- Redo: "${one(d.redo)}"`] : []),
    "",
  ].join("\n");
  appendFileSync(file, head + body);
  try { return writePage("decisions", dir); }
  catch (e) { console.error(`decision saved to decisions.md, but the page was not rebuilt: ${e instanceof Error ? e.message : e}`); return null; }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, dir, ...rest] = process.argv.slice(2);
  const usage = "usage: ledger.mjs init <dir> [--ceiling N] | may <dir> <id> <kind> <estimate> | charge <dir> <id> <credits> | decide <dir> <entry.json> | raise <dir> <ceiling> | status <dir>";
  try {
    if (!dir) throw new Error(usage);
    if (cmd === "init") {
      const i = rest.indexOf("--ceiling");
      const book = init(dir, i >= 0 ? { ceiling: Number(rest[i + 1]) } : {});
      console.log(`ceiling ${book.ceiling}, spent ${book.spent}`);
    } else if (cmd === "may") {
      const [id, kind, estimate] = rest;
      if (!id || !kind || estimate === undefined) throw new Error(usage);
      const r = may(dir, { id, kind, estimate: Number(estimate) });
      console.log(r.reason);
      process.exit(r.ok ? 0 : 3);
    } else if (cmd === "charge") {
      const [id, amount] = rest;
      if (!id || amount === undefined) throw new Error(usage);
      const r = charge(dir, { id, credits: Number(amount) });
      console.log(r.stopped ? `stop: spent ${r.spent}, over the ceiling by ${r.over}` : `spent ${r.spent}, ${r.left} left`);
      process.exit(r.stopped ? 4 : 0);
    } else if (cmd === "decide") {
      const [entry] = rest;
      if (!entry) throw new Error(usage);
      const page = decide(dir, JSON.parse(readFileSync(entry, "utf8")));
      if (page) console.log(`decisions page: ${page}`);
    } else if (cmd === "raise") {
      const [ceiling] = rest;
      if (ceiling === undefined) throw new Error(usage);
      const r = raise(dir, { ceiling: Number(ceiling) });
      console.log(`ceiling ${r.ceiling}, spent ${r.spent}, ${r.left} left${r.stopped ? ", still stopped" : ""}`);
    } else if (cmd === "status") {
      const b = load(dir);
      console.log(`ceiling ${b.ceiling}, spent ${b.spent}, ${Math.max(0, b.ceiling - committed(b))} left${b.stopped ? ", stopped" : ""}`);
    } else throw new Error(usage);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(2);
  }
}
