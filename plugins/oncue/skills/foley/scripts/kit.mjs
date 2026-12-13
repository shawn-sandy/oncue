#!/usr/bin/env node
// @ts-check
/**
 * Renders an OnCue foley kit with earshot and writes foley.json beside short.json.
 *
 *   node kit.mjs presets
 *   node kit.mjs make --folder <folder with short.json> [--preset calm|lively] [--force]
 *   node kit.mjs swap --folder <folder> --role <role> --sound <earshot id> [--gain dB]
 *
 * Each role is one earshot design rendered once, with a fixed seed so a re-run gives the same take. The take's
 * loudest moment and length come from earshot's own measurement (--json), so the engine can put a whoosh's peak on
 * the scene change. Sounds are written to <folder>/foley/<role>.wav.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * @typedef {{ sound: string, want: string, gain: number, align: "onset" | "peak", dur?: number, lowpass?: number, maxSeconds?: number }} RoleSpec
 * @typedef {{ about: string, roles: Record<string, RoleSpec> }} Preset
 * @typedef {{ file: string, gain: number, align: "onset" | "peak", peak: number, lowpass?: number, maxSeconds?: number, sound: string, seed: number }} KitSound
 */

/**
 * Levels are dB on earshot's -14 LUFS renders, set by ear on a test mix so the effects sit under a narrator and the
 * limiter only touches the music's beats. The whoosh is low-passed and cut short: a full-band whoosh read as a
 * scratch on scene changes.
 * @type {Record<string, Preset>}
 */
export const PRESETS = {
  calm: {
    about: "soft and low: a deep whoosh, a quiet tick, a bubble pop, a soft title hit and a shutter-click success",
    roles: {
      whoosh: { sound: "whoosh/deep", want: "a soft deep whoosh for a scene change", gain: -11, align: "peak", dur: 0.9, lowpass: 3000, maxSeconds: 1.1 },
      tick: { sound: "tick/soft", want: "a soft UI tick", gain: -12, align: "onset" },
      pop: { sound: "pop/bubble", want: "a soft bubble pop", gain: -12, align: "onset" },
      title: { sound: "title/bag", want: "a gentle title hit", gain: -10, align: "peak" },
      success: { sound: "success/shutter", want: "a soft success sound", gain: -8, align: "peak" },
    },
  },
  lively: {
    about: "brighter and quicker: a swish, a key tick, a cork pop, a door-thud title hit and a rising success",
    roles: {
      whoosh: { sound: "swish/soft", want: "a quick soft swish for a scene change", gain: -10, align: "peak", lowpass: 5000, maxSeconds: 0.9 },
      tick: { sound: "tick/key", want: "a crisp key tick", gain: -12, align: "onset" },
      pop: { sound: "receive/cork", want: "a small cork pop", gain: -12, align: "onset" },
      title: { sound: "title/door", want: "a punchy title hit", gain: -9, align: "peak" },
      success: { sound: "success/rise", want: "a bright rising success sound", gain: -9, align: "peak" },
    },
  },
};

const SEED = 7;

/** @param {string[]} argv */
function flags(argv) {
  /** @type {Record<string, string>} */
  const opt = {};
  /** @type {string[]} */
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? "";
    if (a === "--force") opt["force"] = "true";
    else if (a.startsWith("--")) { opt[a.slice(2)] = argv[i + 1] ?? ""; i++; } else pos.push(a);
  }
  return { opt, pos };
}

function earshotReady() {
  const r = spawnSync("earshot", ["--help"], { encoding: "utf8" });
  if (r.error) {
    throw new Error('earshot is not installed. Install it with: pip install "earshot @ git+https://github.com/Leonxlnx/earshot" (Python 3.10+; the PyPI name earshot is another project)');
  }
}

/**
 * Renders one role and returns its kit entry.
 * @param {string} folder
 * @param {string} role
 * @param {RoleSpec} spec
 * @returns {KitSound}
 */
function render(folder, role, spec) {
  const file = join("foley", `${role}.wav`);
  // Rendered beside the old take and moved over it only once it passes, so a rejected take changes nothing.
  const draft = join(folder, "foley", `${role}.new.wav`);
  const args = ["make", spec.want, "--sound", spec.sound, "--seed", String(SEED), "--json", "-o", draft];
  if (spec.dur !== undefined) args.push("--dur", String(spec.dur));
  const r = spawnSync("earshot", args, { encoding: "utf8" });
  if (r.status !== 0) {
    rmSync(draft, { force: true });
    throw new Error(`earshot could not render ${role} (${spec.sound}): ${(r.stderr || r.stdout).trim().split("\n").slice(-2).join(" ")}`);
  }
  /** @type {{ sound: string, takes: { peak_s: number, dur_s: number, checks?: { ok: boolean, warnings: string[] } }[] }} */
  const out = JSON.parse(r.stdout);
  const take = out.takes[0];
  if (!take) { rmSync(draft, { force: true }); throw new Error(`earshot returned no take for ${role}`); }
  if (take.checks && !take.checks.ok) console.warn(`warning: ${role} (${out.sound}): ${take.checks.warnings.join(", ")}`);
  /** @type {KitSound} */
  const entry = { file, gain: spec.gain, align: spec.align, peak: Math.round(take.peak_s * 1000) / 1000, sound: out.sound, seed: SEED };
  if (spec.lowpass !== undefined) entry.lowpass = spec.lowpass;
  if (spec.maxSeconds !== undefined) entry.maxSeconds = spec.maxSeconds;
  if (spec.align === "peak" && spec.maxSeconds !== undefined && spec.maxSeconds <= entry.peak) {
    rmSync(draft, { force: true });
    throw new Error(`${role} (${out.sound}): its peak at ${entry.peak} s is past its ${spec.maxSeconds} s cut-off; pick another sound, or edit maxSeconds in foley.json`);
  }
  renameSync(draft, join(folder, file));
  console.log(`${role}: ${out.sound} (${take.dur_s.toFixed(2)} s, peak at ${take.peak_s.toFixed(2)} s) -> ${file}`);
  return entry;
}

/** @param {string} folder */
function kitPath(folder) {
  if (!existsSync(join(folder, "short.json"))) throw new Error(`No short.json in ${folder}`);
  return join(folder, "foley.json");
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { opt } = flags(rest);
  if (cmd === "presets") {
    for (const [name, p] of Object.entries(PRESETS)) console.log(`${name}: ${p.about}`);
    return;
  }
  const folder = resolve(opt["folder"] ?? ".");
  const path = kitPath(folder);
  if (cmd === "make") {
    const name = opt["preset"] ?? "calm";
    const preset = PRESETS[name];
    if (!preset) throw new Error(`No preset "${name}"; use ${Object.keys(PRESETS).join(" or ")}`);
    if (existsSync(path) && opt["force"] !== "true") throw new Error(`${path} exists; pass --force to replace the kit (overrides under slots and beats are kept)`);
    earshotReady();
    mkdirSync(join(folder, "foley"), { recursive: true });
    /** @type {{ kit?: Record<string, KitSound>, slots?: unknown, beats?: unknown, minGap?: unknown }} */
    const old = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
    /** @type {Record<string, KitSound>} */
    const kit = {};
    for (const [role, spec] of Object.entries(preset.roles)) kit[role] = render(folder, role, spec);
    // Roles added with swap are kept as they are, so the kept slots and beats that name them still render.
    for (const [role, sound] of Object.entries(old.kit ?? {})) {
      if (!(role in kit)) { kit[role] = sound; console.log(`${role}: kept (${sound.sound})`); }
    }
    const doc = { foley: 1, preset: name, kit, transition: "whoosh", slots: old.slots ?? {}, beats: old.beats ?? {}, minGap: old.minGap ?? 0.25 };
    writeFileSync(path, JSON.stringify(doc, null, 2) + "\n");
    console.log(`wrote ${path}`);
    return;
  }
  if (cmd === "swap") {
    const role = opt["role"], sound = opt["sound"];
    if (!role || !sound) throw new Error("swap needs --role and --sound, such as --role whoosh --sound swish/soft");
    if (!existsSync(path)) throw new Error(`No ${path} yet; run make first`);
    earshotReady();
    /** @type {{ kit: Record<string, KitSound> }} */
    const doc = JSON.parse(readFileSync(path, "utf8"));
    const was = doc.kit[role];
    /** @type {RoleSpec} */
    const spec = {
      sound, want: sound.replace("/", " "), gain: opt["gain"] !== undefined ? Number(opt["gain"]) : was?.gain ?? -12, align: was?.align ?? "onset",
      ...(was?.lowpass !== undefined ? { lowpass: was.lowpass } : {}), ...(was?.maxSeconds !== undefined ? { maxSeconds: was.maxSeconds } : {}),
    };
    if (!Number.isFinite(spec.gain) || spec.gain < -60 || spec.gain > 12) throw new Error("--gain must be a number of dB from -60 to 12, such as -12");
    doc.kit[role] = render(folder, role, spec);
    writeFileSync(path, JSON.stringify(doc, null, 2) + "\n");
    console.log(`updated ${path}`);
    return;
  }
  console.log("usage: node kit.mjs presets | make --folder <folder> [--preset calm|lively] [--force] | swap --folder <folder> --role <role> --sound <earshot id> [--gain dB]");
  process.exitCode = cmd ? 1 : 0;
}

try { main(); } catch (e) { console.error(`error: ${e instanceof Error ? e.message : String(e)}`); process.exitCode = 1; }
