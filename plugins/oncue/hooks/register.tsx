import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type { Doc, Report } from '../types'

// A pane that shows the format, brand, theme and voice of an OnCue short.json and writes
// each edit straight back to the file, then runs the engine's `check` on it.
// Narration, beat order and cue words are never touched: changing them after a
// voiceover is recorded means recording again.

const PANE = 'oncue-settings'
const COMMAND = 'oncue-settings'
// Change a tag when that value's fields change: it declines what an earlier version stored.
const doc = atom({ plugin: 'oncue', key: 'doc' } as const, null, { shape: 'doc-1' })
const report = atom({ plugin: 'oncue', key: 'report' } as const, null, { shape: 'report-3' })
// Whether the pane shows the engine's whole output under the one-line result.
const details = atom({ plugin: 'oncue', key: 'details' } as const, false, { shape: 'details-1' })
// A workspace engine the person picked with the pane's button: their opt-in, like the enginePath option.
const picked = atom({ plugin: 'oncue', key: 'picked' } as const, '', { shape: 'picked-1' })
// Terminal labels are padded to this many cells so the controls line up in one column.
const LABEL = 12

const COLORS = ['ground', 'card', 'chip', 'rule', 'ink', 'muted', 'accent', 'highlight', 'you', 'panel', 'panelInk', 'panelMuted', 'panelRule'] as const
// The voices engine/src/spec.ts accepts, as the interview offers them: the free one first.
const VOICES = [
  { value: 'kokoro', label: 'Kokoro (free, on this computer)' },
  { value: 'elevenlabs', label: 'ElevenLabs (paid, needs an account)' },
  { value: 'recording', label: 'Your own recording' },
]
// The theme keys and values engine/src/spec.ts accepts, default first.
const THEME: Record<string, readonly string[]> = {
  radius: ['soft', 'sharp', 'round'],
  type: ['regular', 'small', 'large'],
  density: ['regular', 'compact', 'airy'],
  background: ['flat', 'glow', 'subtle'],
  stroke: ['hairline', 'bold'],
  weight: ['semibold', 'heavy'],
  wash: ['none', 'faint', 'light'],
  header: ['brand', 'logo', 'none'],
  backdrop: ['none', 'space', 'calm', 'drift'],
  transition: ['fade', 'blur', '3d'],
  htmlStyle: ['basic', 'organic', 'indie', 'neon', 'corporate'],
}
const FORMATS = ['1080x1920', '1920x1080', '1080x1080', '1080x1350']
const UNSET = '(default)'

type $ = EngineInterface
type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const at = (o: unknown, path: readonly string[]): unknown => path.reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o)
const text = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
const dirOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/'))) || '.'

/** Sets one field, making the objects on the way; `undefined` removes it. */
function setAt(o: Obj, path: readonly string[], value: unknown): void {
  let node = o
  for (const k of path.slice(0, -1)) {
    if (!isObj(node[k])) node[k] = {}
    node = node[k] as Obj
  }
  const last = path[path.length - 1]!
  if (value === undefined) delete node[last]
  else node[last] = value
}

// The brand fields engine/src/spec.ts requires: clearing one would write a short.json every engine command refuses.
const REQUIRED = new Set(['brand.name', 'brand.logo', 'brand.fonts.sans', 'brand.fonts.mono', 'brand.deckFonts.head', 'brand.deckFonts.body'])

/** Why the engine's loadSpec would refuse the spec after this edit, so it is never written; null when it may be. */
function refusal(spec: Obj, path: readonly string[], value: unknown): string | null {
  const key = path.join('.')
  if (value === undefined && REQUIRED.has(key)) return 'is required'
  const lines = Array.isArray(spec.lines) ? (spec.lines as unknown[]) : []
  const hasCover = lines.some((l) => at(l, ['scene', 'kind']) === 'hook' && at(l, ['scene', 'storyCover']) !== undefined)
  if (key === 'theme.wash' && value !== undefined && value !== 'none' && !hasCover) return "needs a hook beat with storyCover (the wash is the story cover's art)"
  return null
}

// How far below the working folder a bare /oncue-settings looks, and the folders it never enters.
const DEPTH = 4
const SKIP = new Set(['node_modules', 'build', 'dist'])

// ponytail: breadth-first walk capped at this many folders; a bigger tree is cut short, give a path there.
const BUDGET = 400

/**
 * Finds the most recently changed short.json up to DEPTH folders below the working folder,
 * skipping dependencies, build output and hidden folders. Answers it and how many were found,
 * and whether the BUDGET cap left folders unlisted, so "none found" is never claimed for a cut search.
 */
async function findSpec($: $): Promise<{ hit: { path: string; count: number } | null; truncated: boolean }> {
  const found: { path: string; mtimeMs: number }[] = []
  let level = ['']
  let budget = BUDGET
  let truncated = false
  for (let depth = 0; depth <= DEPTH && level.length && !truncated; depth++) {
    const next: string[] = []
    for (const dir of level) {
      if (budget === 0) {
        truncated = true
        break
      }
      budget--
      const entries = await (dir ? $.fs.list(dir) : $.fs.list()).catch(() => [])
      for (const e of entries) {
        const path = dir ? `${dir}/${e.name}` : e.name
        if (e.kind === 'file' && e.name === 'short.json') found.push({ path, mtimeMs: e.mtimeMs })
        else if (e.kind === 'dir' && !e.name.startsWith('.') && !SKIP.has(e.name)) next.push(path)
      }
    }
    level = next
  }
  // Newest first; the path breaks a tie so the same tree always opens the same file.
  found.sort((a, b) => b.mtimeMs - a.mtimeMs || a.path.localeCompare(b.path))
  return { hit: found[0] ? { path: found[0].path, count: found.length } : null, truncated }
}

const say = ($: $, path: string, label: string, ok: boolean, body: string): Promise<unknown> => update($, report, () => ({ path, label, ok, text: body }))

/** Reads the spec into the pane; answers its resolved path. */
async function load($: $, path: string): Promise<string> {
  const stat = await $.fs.stat(path, { resolve: true })
  const body = await $.fs.read(path)
  const real = stat.realPath ?? path
  await update($, doc, () => ({ path: real, text: body }))
  // A new file starts with its details closed.
  await update($, details, () => false)
  return real
}

/** Runs one engine command on the open spec and shows its last lines. */
async function run($: $, engine: string, cmd: 'check' | 'stills'): Promise<void> {
  const d = await read($, doc)
  if (!d) return
  // The plugin's own engine unless the enginePath option or the pane's button names another copy (a workspace engine from new-project).
  // A workspace engine never runs on its own: its folder is the repository's code, so running it is the user's opt-in.
  let chosen = engine || (await read($, picked))
  // A pick whose folder lost its packages (deleted, reinstalling) is dropped, so the plugin's own engine runs and the button can come back.
  if (!engine && chosen && !(await $.fs.exists(`${chosen}/node_modules`))) {
    await update($, picked, () => '')
    chosen = ''
  }
  const argv = ['node', `${chosen || `${$.plugin.root}/engine`}/dist/cli.js`, cmd, d.path]
  if (cmd === 'stills') {
    // The recording only when both halves are there: the engine refuses one without the other.
    const dir = dirOf(d.path)
    if ((await $.fs.exists(`${dir}/words.json`)) && (await $.fs.exists(`${dir}/voiceover.mp3`)))
      argv.push('--words', `${dir}/words.json`, '--audio', `${dir}/voiceover.mp3`)
  }
  // Opening a file claims the report for it, so a run reports only while the report is still its file's:
  // one that ends, or even starts, after another file was opened leaves that file's report alone. update
  // reads the live report, where read() in this dispatch would still show the file as it stood at the start.
  const done = (ok: boolean, body: string, fix?: string) =>
    update($, report, (now) => (now?.path === d.path ? { path: d.path, label: cmd, ok, text: body, ...(fix ? { fix } : {}) } : now))
  // Each run starts with its details closed: what was opened belonged to the last result.
  await update($, details, () => false)
  await done(true, `${cmd} running...`)
  try {
    const r = await $.process.run(argv, { cwd: dirOf(d.path), timeoutMs: cmd === 'stills' ? 600_000 : 60_000 })
    const all = `${r.stdout}\n${r.stderr}`.trim()
    // The missing package's name sits at the top of a long trace, past the tail shown: test the whole output.
    // Only a failed run: a passing check prints every narration line, and one may quote this very error.
    const missing = r.exitCode !== 0 ? /Cannot find (?:module|package) '([^']+)'/.exec(all) : null
    let out = all.split('\n').slice(-14).join('\n') || `exit ${r.exitCode}`
    let fix: string | undefined
    if (missing) {
      // An installed plugin never has node_modules (setup never installs into the plugin cache):
      // offer an installed workspace engine behind a button, never run it unasked.
      const local = `${await $.session.cwd()}/oncue-engine`
      if (!chosen && (await $.fs.exists(`${local}/node_modules`))) fix = local
      const tip = fix ? ` Or press Use workspace engine, or set the enginePath option in /config to ${local}.` : ''
      out = `The engine is not installed yet (it cannot load ${missing[1]}): ask Claude to set up OnCue.${tip}`
    }
    await done(r.exitCode === 0, out, fix)
  } catch (err) {
    await done(false, err instanceof Error ? err.message : String(err))
  }
}

/** Writes one field to short.json, unless the file changed since the pane read it, then checks it. */
async function apply($: $, engine: string, path: readonly string[], value: unknown): Promise<void> {
  const d = await read($, doc)
  if (!d) return
  let spec: unknown
  try {
    spec = JSON.parse(d.text)
  } catch {
    await say($, d.path, 'edit', false, 'short.json is not valid JSON; fix it, then press Reload.')
    return
  }
  if (!isObj(spec)) return
  const problem = refusal(spec, path, value)
  if (problem) {
    await say($, d.path, 'edit', false, `${path.join('.')}: ${problem}. Not written.`)
    return
  }
  setAt(spec, path, value)
  const body = `${JSON.stringify(spec, null, 2)}\n`
  // ponytail: compare-then-replace, not atomic; a writer in the gap between the compare and the rename is lost.
  // ifVersion would not close it: it guards only against other ifVersion writers, not Claude's tools or an editor.
  if ((await $.fs.read(d.path)) !== d.text) {
    await load($, d.path)
    await say($, d.path, 'edit', false, 'short.json changed since the pane read it. Reloaded it: make the edit again.')
    return
  }
  // Written beside it, then renamed over it in one step, so nothing ever reads a half-written spec.
  // The name is predictable: clear a leftover (a link there goes, not its target), then create it
  // only while nothing is there, so a link planted meanwhile is refused instead of written through.
  const tmp = `${d.path}.oncue.tmp`
  try {
    await $.fs.remove(tmp).catch(() => undefined)
    if (!(await $.fs.write(tmp, body, { ifVersion: 0 })).isSet) throw new Error(`${tmp} appeared while writing`)
    await $.fs.rename(tmp, d.path)
  } catch (err) {
    await $.fs.remove(tmp).catch(() => undefined)
    await say($, d.path, 'edit', false, `Not written: ${err instanceof Error ? err.message : String(err)}`)
    return
  }
  await update($, doc, () => ({ ...d, text: body }))
  await run($, engine, 'check')
}

export const register: Register = (on, options) => {
  const engine = typeof options.enginePath === 'string' ? options.enginePath.replace(/\/+$/, '') : ''

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: COMMAND, description: 'Show and edit an OnCue short.json (format, brand, theme, voice) in a pane', argumentHint: '[path to short.json]' })
    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    // A file picked in the prompt arrives as an @ mention: the @ marks it, it is not part of the path.
    const given = e.args.trim().replace(/^@/, '')
    let path = given || 'short.json'
    let note = ''
    // No path and none here: look in the folders below, so a spec in projects/<name>/<NNN>/ still opens.
    if (!given && !(await $.fs.exists(path))) {
      const { hit, truncated } = await findSpec($)
      if (!hit) {
        const where = truncated ? `in the first ${BUDGET} folders (search stopped after ${BUDGET} folders)` : `here or up to ${DEPTH} folders below`
        return { text: `No short.json ${where}. Give the path: /${COMMAND} path/to/short.json` }
      }
      path = hit.path
      if (hit.count > 1) note = ` It is the newest of ${hit.count} found; give a path to open another.`
      // A cut search may have missed a newer spec: say so, so the pick is not taken as the newest overall.
      if (truncated) note += ` The search stopped after ${BUDGET} folders, so a newer short.json may sit further on; give a path to open it.`
    }
    if (!(await $.fs.exists(path))) return { text: `No ${path} here. Give the path: /${COMMAND} path/to/short.json` }
    await say($, await load($, path), 'check', true, 'check running...')
    await $.ui.open({ id: PANE, title: 'OnCue settings' })
    await run($, engine, 'check')
    return { text: `OnCue settings opened for ${path}.${note}` }
  })

  // When Claude edits the open short.json, read it again so the pane never shows a stale file.
  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    const d = await read($, doc)
    const file = 'file_path' in e && typeof e.file_path === 'string' ? e.file_path : ''
    if (!d || (e.tool !== 'Edit' && e.tool !== 'Write') || !file) return result
    // load keeps the resolved path, so an edit through a link matches only once resolved too.
    const isSame =
      file === d.path ||
      d.path.endsWith(`/${file}`) ||
      (await $.fs.stat(file, { resolve: true }).then(
        (s) => s.realPath === d.path,
        () => false,
      ))
    if (isSame) await load($, d.path)
    return result
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Select, Input, Button, Code } = $.ui.resolve(e)
    const d = await read($, doc)
    const r = await read($, report)
    const open = await read($, details)
    // A deck's or a kept take's files count too: any recording means a new voice is a new recording.
    const isRecorded = d ? (await $.fs.list(dirOf(d.path)).catch(() => [])).some((f) => /^voiceover.*\.mp3$/.test(f.name)) : false
    // ponytail: padding aligns only in a monospace terminal; desktop lays its own labels out.
    const pad = (label: string) => (e.surface === 'terminal' ? label.padEnd(LABEL) : label)
    if (!d) return <Text dimColor>No short.json open. Run /{COMMAND} [path].</Text>

    let spec: unknown
    try {
      spec = JSON.parse(d.text)
    } catch (err) {
      return (
        <Box flexDirection="column">
          <Text>{d.path} is not valid JSON: {err instanceof Error ? err.message : ''}</Text>
          <Button key="reload" label="Reload" onPress={() => void load($, d.path)} />
        </Box>
      )
    }

    const lines = Array.isArray(at(spec, ['lines'])) ? (at(spec, ['lines']) as unknown[]) : []
    const kinds = lines.map((l) => text(at(l, ['scene', 'kind'])) || '?').join(', ')
    const wide = text(at(spec, ['format', 'width']))
    const tall = text(at(spec, ['format', 'height']))
    const size = `${wide}x${tall}`
    const voice = text(at(spec, ['voice', 'use']))
    const field = (path: readonly string[], label: string, check?: (v: string) => string | null) => (
      <Box key={`pad.${path.join('.')}`} paddingBottom={1}>
      <Input
        key={path.join('.')}
        label={pad(label)}
        value={text(at(spec, path))}
        onSubmit={(raw) => {
          const v = raw.trim()
          const problem = check?.(v) ?? null
          if (problem) void say($, d.path, 'edit', false, `${path.join('.')}: ${problem}. Not written.`)
          else void apply($, engine, path, v === '' ? undefined : v)
        }}
      />
      </Box>
    )
    const hex = (v: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? null : 'needs #rrggbb')
    const side = (key: 'width' | 'height') => (
      <Box key={`pad.format.${key}`} paddingBottom={1}>
      <Input
        key={`format.${key}`}
        label={pad(key)}
        value={key === 'width' ? wide : tall}
        onSubmit={(raw) => {
          const n = Number(raw.trim())
          if (!Number.isInteger(n) || n <= 0) void say($, d.path, 'edit', false, `format.${key}: needs a whole number. Not written.`)
          else void apply($, engine, ['format', key], n)
        }}
      />
      </Box>
    )

    /** One bordered group of fields under a bold heading. */
    const section = (title: string, children: RenderChildren) => (
      <Box key={`section.${title}`} flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
        <Text bold>{title}</Text>
        {children}
      </Box>
    )
    /** A brand colour field with a swatch of the colour it holds, when that is a valid hex. */
    const color = (c: string) => {
      const v = text(at(spec, ['brand', 'colors', c]))
      return (
        <Box key={`color.${c}`} flexDirection="row" gap={1} width="50%" paddingBottom={1}>
          {field(['brand', 'colors', c], c, hex)}
          <Text color={hex(v) ? undefined : v}>{hex(v) ? '  ' : '██'}</Text>
        </Box>
      )
    }
    // A run that began before another file was opened may still report: show only this file's.
    const mine = r?.path === d.path ? r : null
    const out = mine ? mine.text.split('\n').filter((l) => l.trim()) : []
    // The engine prints its warnings after the verdict, so the verdict is the last line that is not one.
    const warnings = out.filter((l) => l.startsWith('warning:')).length
    const verdict = out.filter((l) => !l.startsWith('warning:')).at(-1) ?? out.at(-1) ?? ''

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text bold>{text(at(spec, ['title'])) || 'Untitled'}</Text>
          <Text dimColor wrap="truncate-start">{d.path}</Text>
          <Text dimColor>{lines.length} beats: {kinds}</Text>
        </Box>

        <Box flexDirection="row" gap={1}>
          <Button key="stills" label="Render stills" hotkey="s" variant="primary" onPress={() => void run($, engine, 'stills')} />
          <Button key="check" label="Check" hotkey="c" onPress={() => void run($, engine, 'check')} />
          <Button key="reload" label="Reload" hotkey="r" onPress={() => void load($, d.path)} />
        </Box>

        {/* One line: the verdict (or the install hint) and a warning count; the rest waits behind Show details. */}
        {mine && (
          <Box flexDirection="column">
            <Box flexDirection="row" gap={1}>
              <Text color={mine.ok ? undefined : 'red'} wrap="truncate-end">
                {mine.label}: {verdict}
                {warnings ? ` (${warnings} warning${warnings === 1 ? '' : 's'})` : ''}
              </Text>
              {mine.fix && (mine.label === 'check' || mine.label === 'stills') && (
                <Button
                  key="use-workspace"
                  label="Use workspace engine"
                  hotkey="w"
                  onPress={async () => {
                    // Another file may have opened since this was drawn: the press belongs to the report it was shown with.
                    if ((await read($, doc))?.path !== mine.path) return
                    await update($, picked, () => mine.fix ?? '')
                    await run($, engine, mine.label as 'check' | 'stills')
                  }}
                />
              )}
              {out.length > 1 && <Button key="details" label={open ? 'Hide details' : 'Show details'} hotkey="d" plain onPress={() => void update($, details, (v) => !v)} />}
            </Box>
            {open && out.length > 1 && (
              // No scrolling Box: in a Pane that would pin the fields below. run() already keeps the last 14 lines.
              <Code source={mine.text} wrap="wrap" />
            )}
          </Box>
        )}

        {section('Format', [
          <Box key="pad.format" paddingBottom={1}>
          <Select
          key="format"
          label={pad('size')}
          options={(FORMATS.includes(size) ? FORMATS : [...FORMATS, size]).map((f) => ({ value: f, label: f === size && !FORMATS.includes(f) ? `${f} (custom)` : f }))}
          value={size}
          onSelect={(v) => {
            const [fw, fh] = v.split('x').map(Number)
            if (v !== size) void apply($, engine, ['format'], { ...(isObj(at(spec, ['format'])) ? (at(spec, ['format']) as Obj) : {}), width: fw, height: fh })
          }}
        />
          </Box>,
          side('width'),
          side('height'),
        ])}

        {section('Theme', Object.entries(THEME).map(([key, values]) => {
          const now = text(at(spec, ['theme', key]))
          // The default is the (default) option, so it is not listed again.
          const rest = values.slice(1)
          const extra = now && !rest.includes(now) ? [now] : []
          return (
            <Box key={`pad.theme.${key}`} paddingBottom={1}>
            <Select
              key={`theme.${key}`}
              label={pad(key)}
              options={[{ value: UNSET, label: `${values[0]} ${UNSET}` }, ...[...rest, ...extra].map((v) => ({ value: v }))]}
              value={now || UNSET}
              onSelect={(v) => void apply($, engine, ['theme', key], v === UNSET ? undefined : v)}
            />
            </Box>
          )
        }))}

        {section('Voice', [
          <Box key="pad.voice" paddingBottom={1}>
          <Select
            key="voice.use"
            label={pad('voice')}
            options={[{ value: UNSET, label: 'Not chosen: OnCue asks before recording' }, ...VOICES, ...(voice && !VOICES.some((v) => v.value === voice) ? [{ value: voice }] : [])]}
            value={voice || UNSET}
            onSelect={(v) => {
              if (v !== (voice || UNSET)) void apply($, engine, ['voice', 'use'], v === UNSET ? undefined : v)
            }}
          />
          </Box>,
          <Text key="voice-note" dimColor>
            {isRecorded
              ? 'This video already has a recording. A new voice means recording and rendering it again; picking one here does neither.'
              : 'Picking a voice here records nothing and charges nothing.'}
          </Text>,
        ])}

        {section('Brand', [
          field(['brand', 'name'], 'name'),
          field(['brand', 'logo'], 'logo'),
          <Text key="colors" dimColor>Colours</Text>,
          <Box key="color-grid" flexDirection="row" flexWrap="wrap">
            {COLORS.map(color)}
          </Box>,
          <Text key="fonts" dimColor>Fonts</Text>,
          field(['brand', 'fonts', 'sans'], 'video sans'),
          field(['brand', 'fonts', 'mono'], 'video mono'),
          field(['brand', 'deckFonts', 'head'], 'deck head'),
          field(['brand', 'deckFonts', 'body'], 'deck body'),
          field(['brand', 'deckFonts', 'mono'], 'deck mono'),
        ])}

        <Text dimColor>Narration, order and cues are edited in short.json, not here.</Text>
      </Box>
    )
  })
}
