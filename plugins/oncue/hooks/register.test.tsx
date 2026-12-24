import { expect, test } from 'claude-code/testing'

const PATH = '/proj/short.json'
const SPEC = {
  title: 'Demo',
  format: { width: 1080, height: 1920 },
  brand: { name: 'Acme', colors: { ink: '#ffffff' } },
  theme: { radius: 'sharp' },
  lines: [{ vo: 'Hello there.', scene: { kind: 'hook', headline: 'Hi' } }],
  extra: { kept: true },
}
const PANE = {
  plugin: 'oncue',
  component: 'Pane',
  requestId: 'oncue-settings',
  props: { title: 'OnCue settings', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} },
} as const

/** `/oncue-settings /proj/short.json`, as an SDK caller would run it. */
const OPEN = { command: 'oncue-settings', args: PATH, origin: { kind: 'sdk' }, presentation: { isFullscreen: false, columns: 80 } } as const

type Files = Map<string, string>
type Hook = (name: string, hook: (...args: never[]) => unknown) => void

type Extra = {
  /** Link spellings and the file each resolves to. */
  links?: Record<string, string>
  /** Collects every path `fs.write` is called on. */
  writes?: string[]
  /** What the engine prints for an argv; may wait. */
  stdout?: (argv: string[]) => string | Promise<string>
  /** The engine's exit code, or one per argv; 0 when absent. */
  exitCode?: number | ((argv: string[]) => number)
  /** Runs before `fs.exists` answers; may wait. */
  beforeExists?: (path: string) => void | Promise<void>
}

/** Stands in for the engine: an in-memory disk, and a process runner that records each argv. */
function host(on: Hook, files: Files, runs: string[][], extra: Extra = {}): void {
  on('fs.exists', (async (_: unknown, e: { path: string }) => {
    await extra.beforeExists?.(e.path)
    return { value: files.has(e.path) }
  }) as never)
  on('fs.stat', ((_: unknown, e: { path: string }) => ({ value: { kind: 'file', size: 1, mtimeMs: 0, isLink: false, realPath: extra.links?.[e.path] ?? e.path } })) as never)
  on('fs.read', ((_: unknown, e: { path: string }) => ({ value: files.get(e.path) ?? '' })) as never)
  on('fs.write', ((_: unknown, e: { path: string; text: string; ifVersion?: number }) => {
    extra.writes?.push(e.path)
    // ifVersion 0: create only while nothing is there, a link included.
    if (e.ifVersion === 0 && (files.has(e.path) || extra.links?.[e.path])) return { value: { isSet: false, version: 1 } }
    files.set(e.path, e.text)
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: 1 } }
  }) as never)
  on('fs.rename', ((_: unknown, e: { from: string; to: string }) => {
    files.set(e.to, files.get(e.from) ?? '')
    files.delete(e.from)
    return { value: undefined }
  }) as never)
  on('fs.remove', ((_: unknown, e: { path: string }) => {
    files.delete(e.path)
    return { value: undefined }
  }) as never)
  on('process.run', (async (_: unknown, e: { argv: string[] }) => {
    runs.push([...e.argv])
    const stdout = (await extra.stdout?.(e.argv)) ?? '9 beats. OK.'
    return { value: { exitCode: (typeof extra.exitCode === 'function' ? extra.exitCode(e.argv) : extra.exitCode) ?? 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  }) as never)
  on('ui.open', (() => ({ value: { isPlaced: true } })) as never)
  on('session.cwd', (() => ({ value: CWD })) as never)
}

const fresh = (): Files => new Map([[PATH, `${JSON.stringify(SPEC, null, 2)}\n`]])

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: a theme pick is written to short.json, the rest kept, and checked`, { options: { enginePath: '/eng/' } }, async ($, on) => {
    const files = fresh()
    const runs: string[][] = []
    host(on as unknown as Hook, files, runs)

    await $.command.run(OPEN)
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Demo/ }))?.text).toBe('Demo')

    await ui.select({ key: 'theme.backdrop', value: 'space' })
    const saved = JSON.parse(files.get(PATH)!)
    expect(saved.theme).toEqual({ radius: 'sharp', backdrop: 'space' })
    expect(saved.lines).toEqual(SPEC.lines)
    expect(saved.extra).toEqual({ kept: true })
    expect(runs.at(-1)).toEqual(['node', '/eng/dist/cli.js', 'check', PATH])

    await ui.select({ key: 'theme.radius', value: '(default)' })
    expect('radius' in JSON.parse(files.get(PATH)!).theme).toBe(false)
    await ui.unmount()
  })
}

test('an edit made elsewhere since the pane read the file is not overwritten', { options: { enginePath: '/eng' } }, async ($, on) => {
  const files = fresh()
  const runs: string[][] = []
  host(on as unknown as Hook, files, runs)

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const theirs = files.get(PATH)!.replace('Demo', 'Their title')
  files.set(PATH, theirs)

  await ui.select({ key: 'theme.backdrop', value: 'space' })
  expect(files.get(PATH)).toBe(theirs)
  expect((await ui.find({ type: 'Text', text: /changed since/ }))).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /Their title/ }))?.text).toBe('Their title')
  await ui.unmount()
})

test('a colour that is not #rrggbb is refused and the file left as it was', async ($, on) => {
  const files = fresh()
  const before = files.get(PATH)
  host(on as unknown as Hook, files, [])

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.input({ key: 'brand.colors.ink', text: 'white' })
  expect(files.get(PATH)).toBe(before)
  expect((await ui.find({ type: 'Text', text: /needs #rrggbb/ }))).toBeDefined()

  await ui.input({ key: 'brand.colors.ink', text: '#101010' })
  expect(JSON.parse(files.get(PATH)!).brand.colors.ink).toBe('#101010')
  await ui.unmount()
})

test('labels carry no colon of their own, the default is listed once, and the result sits above the fields', async ($, on) => {
  host(on as unknown as Hook, fresh(), [])

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  // The surface adds its own ": " after a label.
  for (const el of [...(await ui.findAll({ type: 'Select' })), ...(await ui.findAll({ type: 'Input' }))])
    expect(String(el.props.label)).not.toMatch(/:\s*$/)

  const type = await ui.find({ type: 'Select', key: 'theme.type' })
  const values = (type?.props.options as { value: string }[]).map((o) => o.value)
  expect(values.filter((v) => v === 'regular')).toEqual([])
  expect(values).toContain('small')

  const texts = (await ui.findAll({ type: 'Text' })).map((t) => t.text)
  const result = texts.findIndex((t) => /OK/.test(t))
  expect(result).toBeGreaterThan(-1)
  expect(result).toBeLessThan(texts.indexOf('Format'))
  await ui.unmount()
})

test('the actions sit above the fields and a cut path keeps its file name', async ($, on) => {
  host(on as unknown as Hook, fresh(), [])

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const all = await ui.findAll({})
  const at = (key: string) => all.findIndex((el) => el.key === key)
  expect(at('stills')).toBeGreaterThan(-1)
  expect(at('stills')).toBeLessThan(at('format'))
  expect((await ui.find({ type: 'Text', text: PATH }))?.props.wrap).toBe('truncate-start')
  await ui.unmount()
})

test('a long engine report shows its last line until details are opened, and closes again', async ($, on) => {
  host(on as unknown as Hook, fresh(), [], { stdout: () => 'first line\nsecond line\nError: last line' })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /check: Error: last line/ })).toBeDefined()
  expect(await ui.find({ text: /first line/ })).toBeUndefined()

  await ui.press({ key: 'details' })
  expect((await ui.find({ type: 'Code' }))?.text).toMatch(/first line[\s\S]*Error: last line/)

  await ui.press({ key: 'details' })
  expect(await ui.find({ type: 'Code' })).toBeUndefined()
  expect(await ui.find({ text: /first line/ })).toBeUndefined()
  await ui.unmount()
})

test('warnings printed after the verdict do not replace it in the one-line result', async ($, on) => {
  host(on as unknown as Hook, fresh(), [], { stdout: () => '1 hook  Hello there.\n\n1 beats. OK.\nwarning: ink on ground is low contrast\nwarning: beat 1 is long' })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /check: 1 beats\. OK\..*2 warnings/ })).toBeDefined()
  await ui.unmount()
})

test('a new run closes details the person opened on the last one', async ($, on) => {
  host(on as unknown as Hook, fresh(), [], { stdout: () => 'first line\nsecond line\nError: last line' })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'details' })
  expect(await ui.find({ type: 'Code' })).toBeDefined()

  await ui.press({ key: 'check' })
  expect(await ui.find({ type: 'Code' })).toBeUndefined()
  expect((await ui.find({ key: 'details' }))?.text).toBe('Show details')
  await ui.unmount()
})

test('the details box does not take over the pane scroll', async ($, on) => {
  host(on as unknown as Hook, fresh(), [], { stdout: () => 'first line\nsecond line\nError: last line' })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'details' })
  expect((await ui.findAll({ type: 'Box' })).filter((b) => b.props.overflowY === 'scroll')).toEqual([])
  await ui.unmount()
})

test('a one-line report has no details button', async ($, on) => {
  host(on as unknown as Hook, fresh(), [])

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /9 beats\. OK\./ })).toBeDefined()
  expect(await ui.find({ key: 'details' })).toBeUndefined()
  await ui.unmount()
})

test('without an engine path the plugin runs its own engine', async ($, on) => {
  const files = fresh()
  const runs: string[][] = []
  host(on as unknown as Hook, files, runs)

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'format', value: '1920x1080' })
  expect(JSON.parse(files.get(PATH)!).format).toEqual({ width: 1920, height: 1080 })
  const [node, cli, cmd, spec] = runs.at(-1) ?? []
  expect([node, cmd, spec]).toEqual(['node', 'check', PATH])
  expect(cli).toMatch(/\/engine\/dist\/cli\.js$/)
  expect(cli).not.toMatch(/^\/eng\//)
  await ui.unmount()
})

test('an edit replaces short.json whole, through a file beside it, and leaves nothing behind', async ($, on) => {
  const files = fresh()
  const writes: string[] = []
  host(on as unknown as Hook, files, [], { writes })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'theme.backdrop', value: 'drift' })
  expect(JSON.parse(files.get(PATH)!).theme.backdrop).toBe('drift')
  // A write straight onto short.json truncates it first: a reader or a failed write can find it part written.
  expect(writes).not.toContain(PATH)
  expect([...files.keys()]).toEqual([PATH])
  await ui.unmount()
})

test('an edit Claude makes through a link to the open file reloads the pane', async ($, on) => {
  const files = fresh()
  host(on as unknown as Hook, files, [], { links: { '/link/short.json': PATH } })
  on('tool.call', (() => {
    files.set(PATH, files.get(PATH)!.replace('Demo', 'Edited by Claude'))
    return { result: { filePath: '/link/short.json', oldString: 'Demo', newString: 'Edited by Claude', originalFile: '', structuredPatch: [], userModified: false, replaceAll: false } }
  }) as never)

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await $.tool.call({ tool: 'Edit', file_path: '/link/short.json', old_string: 'Demo', new_string: 'Edited by Claude' })
  expect(await ui.find({ type: 'Text', text: /Edited by Claude/ })).toBeDefined()
  await ui.unmount()
})

test('a check that finishes after another file was opened does not report under it', async ($, on) => {
  const OTHER = '/other/short.json'
  const files = fresh()
  files.set(OTHER, `${JSON.stringify({ ...SPEC, title: 'Other' }, null, 2)}\n`)
  let started = (): void => {}
  const isStarted = new Promise<void>((r) => {
    started = r
  })
  let release = (): void => {}
  const gate = new Promise<void>((r) => {
    release = r
  })
  host(on as unknown as Hook, files, [], {
    stdout: async (argv) => {
      if (argv.at(-1) !== PATH) return 'other file: OK'
      started()
      await gate
      return 'first file: OK'
    },
  })

  // The first file's check is running when the second file is opened, and ends after it.
  const first = $.command.run(OPEN)
  await isStarted
  await $.command.run({ ...OPEN, args: OTHER })
  release()
  await first
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Other/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /first file/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /other file/ })).toBeDefined()
  await ui.unmount()
})

test('a link planted at the temp name is not written through', async ($, on) => {
  const files = fresh()
  const TMP = `${PATH}.oncue.tmp`
  files.set('/etc/target', 'theirs')
  // The planted name stays a link even after a remove: the write must still refuse it.
  host(on as unknown as Hook, files, [], { links: { [TMP]: '/etc/target' } })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const before = files.get(PATH)
  await ui.select({ key: 'theme.backdrop', value: 'drift' })
  expect(files.get('/etc/target')).toBe('theirs')
  expect(files.get(PATH)).toBe(before)
  expect(await ui.find({ type: 'Text', text: /Not written/ })).toBeDefined()
  await ui.unmount()
})

test('a stills run that has not yet started when another file opens does not report under it', async ($, on) => {
  const OTHER = '/other/short.json'
  const files = fresh()
  files.set(OTHER, `${JSON.stringify({ ...SPEC, title: 'Other' }, null, 2)}\n`)
  let started = (): void => {}
  const isStarted = new Promise<void>((r) => {
    started = r
  })
  let release = (): void => {}
  const gate = new Promise<void>((r) => {
    release = r
  })
  host(on as unknown as Hook, files, [], {
    stdout: (argv) => `${argv[2]} of ${argv.at(-1)}: OK`,
    // Stills asks whether the recording sits beside the spec before it says it is running: hold it there.
    beforeExists: async (path) => {
      if (path !== '/proj/words.json') return
      started()
      await gate
    },
  })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const stills = ui.press({ key: 'stills' })
  await isStarted
  await $.command.run({ ...OPEN, args: OTHER })
  release()
  await stills
  expect(await ui.find({ type: 'Text', text: /Other/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /stills/ })).toBeUndefined()
  // The second file keeps its own result: the late run neither replaces nor hides it.
  expect(await ui.find({ type: 'Text', text: /check of \/other\/short\.json: OK/ })).toBeDefined()
  await ui.unmount()
})

/** The working folder the hooks see: `claude plugin test` runs them from the mod's own folder. */
// The mod tsconfig types no import.meta.url; the test runtime has it.
const CWD = new URL('..', (import.meta as ImportMeta & { url: string }).url).pathname.replace(/\/$/, '')

/** Answers `fs.list` from the in-memory disk: each folder's direct entries, a file's mtime from `mtimes`. */
function lister(on: Hook, files: Files, mtimes: Record<string, number> = {}): void {
  on('fs.list', ((_: unknown, e: { path?: string }) => {
    const dir = `${e.path ?? CWD}/`
    const seen = new Map<string, 'file' | 'dir'>()
    for (const key of files.keys()) {
      if (!key.startsWith(dir)) continue
      const [name, ...rest] = key.slice(dir.length).split('/')
      if (name) seen.set(name, rest.length ? 'dir' : 'file')
    }
    const value = [...seen].map(([name, kind]) => ({ name, kind, size: 1, mtimeMs: mtimes[dir + name] ?? 0, isLink: false }))
    return { value }
  }) as never)
}

const BARE = { ...OPEN, args: '' } as const
const body = (title: string): string => `${JSON.stringify({ ...SPEC, title }, null, 2)}\n`
/** A disk holding these specs, each at a path under the working folder. */
const disk = (specs: Record<string, string>): Files => new Map(Object.entries(specs).map(([rel, title]) => [`${CWD}/${rel}`, body(title)]))

test('with no path, a short.json in a folder below is found and opened', async ($, on) => {
  const files = disk({ 'projects/demo/001/short.json': 'Nested' })
  host(on as unknown as Hook, files, [])
  lister(on as unknown as Hook, files)

  const r = await $.command.run(BARE)
  expect(r?.text).toMatch(/opened for projects\/demo\/001\/short\.json/)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^Nested$/ })).toBeDefined()
  await ui.unmount()
})

test('with no path and several specs, the most recently changed one opens and the reply says so', async ($, on) => {
  const files = disk({ 'a/short.json': 'Older', 'b/c/short.json': 'Newer' })
  host(on as unknown as Hook, files, [])
  lister(on as unknown as Hook, files, { [`${CWD}/a/short.json`]: 1, [`${CWD}/b/c/short.json`]: 5 })

  const r = await $.command.run(BARE)
  expect(r?.text).toMatch(/b\/c\/short\.json/)
  expect(r?.text).toMatch(/newest of 2/)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^Newer$/ })).toBeDefined()
  await ui.unmount()
})

test('with no path, specs inside dependencies, build output and hidden folders are not opened', async ($, on) => {
  const files = disk({ 'node_modules/pkg/short.json': 'Dep', '.git/short.json': 'Hidden', 'build/short.json': 'Built', 'dist/short.json': 'Dist' })
  host(on as unknown as Hook, files, [])
  lister(on as unknown as Hook, files)

  // The reply comes before the pane would open, so this reply means nothing opened.
  const r = await $.command.run(BARE)
  expect(r?.text).toMatch(/^No short\.json here or up to 4 folders below/)
})

test('with no path, the search reaches four folders down and no further', async ($, on) => {
  const deep = disk({ 'a/b/c/d/e/short.json': 'Too deep' })
  host(on as unknown as Hook, deep, [])
  lister(on as unknown as Hook, deep)
  expect((await $.command.run(BARE))?.text).toMatch(/^No short\.json here or up to 4 folders below/)

  deep.set(`${CWD}/a/b/c/d/short.json`, body('Four down'))
  expect((await $.command.run(BARE))?.text).toMatch(/opened for a\/b\/c\/d\/short\.json/)
})

test('with no path and specs changed at the same moment, the first by path opens', async ($, on) => {
  const files = disk({ 'b/short.json': 'B', 'a/short.json': 'A' })
  host(on as unknown as Hook, files, [])
  lister(on as unknown as Hook, files)
  expect((await $.command.run(BARE))?.text).toMatch(/opened for a\/short\.json/)
})

test('with no path, a search cut short by the folder cap says so instead of claiming there is none', async ($, on) => {
  // 401 folders at the top, so the cap stops the walk before every folder is listed.
  const files: Files = new Map(Array.from({ length: 401 }, (_, i) => [`${CWD}/f${String(i).padStart(3, '0')}/notes.txt`, ''] as [string, string]))
  host(on as unknown as Hook, files, [])
  lister(on as unknown as Hook, files)
  const r = await $.command.run(BARE)
  expect(r?.text).toMatch(/search stopped after 400 folders/)
  expect(r?.text).not.toMatch(/up to 4 folders below/)
})

test('with no path, a spec found by a search the folder cap cut short opens with a warning', async ($, on) => {
  // f000 holds an older spec; the newer one in f400 sits past the cap and is never listed.
  const files: Files = new Map(Array.from({ length: 401 }, (_, i) => [`${CWD}/f${String(i).padStart(3, '0')}/notes.txt`, ''] as [string, string]))
  files.set(`${CWD}/f000/short.json`, body('Older'))
  files.set(`${CWD}/f400/short.json`, body('Newer'))
  host(on as unknown as Hook, files, [])
  lister(on as unknown as Hook, files, { [`${CWD}/f000/short.json`]: 1, [`${CWD}/f400/short.json`]: 9 })
  const r = await $.command.run(BARE)
  expect(r?.text).toMatch(/opened for f000\/short\.json/)
  expect(r?.text).toMatch(/search stopped after 400 folders/)
})

test('a path picked as a file mention, with its leading @, opens the file', async ($, on) => {
  const files = disk({ 'projects/demo/001/short.json': 'Mentioned' })
  host(on as unknown as Hook, files, [])

  const r = await $.command.run({ ...OPEN, args: '@projects/demo/001/short.json' })
  expect(r?.text).toMatch(/opened for projects\/demo\/001\/short\.json/)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^Mentioned$/ })).toBeDefined()
  await ui.unmount()
})

test('without an engine path, a workspace engine is never run, only suggested when a package is missing', async ($, on) => {
  const files = fresh()
  // The fake disk answers exists for an exact key, so the folder itself stands in.
  files.set(`${CWD}/oncue-engine/node_modules`, '')
  const runs: string[][] = []
  host(on as unknown as Hook, files, runs, { stdout: () => "Error: Cannot find module 'sharp'", exitCode: 1 })

  await $.command.run(OPEN)
  // A folder in the working tree is the repository's code, not OnCue's: running it needs the enginePath opt-in.
  expect(runs.at(-1)?.[1]).not.toBe(`${CWD}/oncue-engine/dist/cli.js`)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: new RegExp(`enginePath.*${CWD}/oncue-engine`) })).toBeDefined()
  await ui.unmount()
})

test('pressing Use workspace engine runs the failed command again with it, and later runs keep it', async ($, on) => {
  const files = fresh()
  files.set(`${CWD}/oncue-engine/node_modules`, '')
  const runs: string[][] = []
  // The plugin's own copy has no packages; the workspace copy does.
  const workspace = (argv: string[]) => argv[1] === `${CWD}/oncue-engine/dist/cli.js`
  host(on as unknown as Hook, files, runs, {
    stdout: (argv) => (workspace(argv) ? '9 beats. OK.' : "Error: Cannot find module 'sharp'"),
    exitCode: (argv) => (workspace(argv) ? 0 : 1),
  })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'stills' })
  expect(runs.at(-1)?.[1]).not.toBe(`${CWD}/oncue-engine/dist/cli.js`)

  await ui.press({ key: 'use-workspace' })
  expect(runs.at(-1)?.slice(1, 3)).toEqual([`${CWD}/oncue-engine/dist/cli.js`, 'stills'])
  expect(await ui.find({ type: 'Text', text: /9 beats\. OK\./ })).toBeDefined()

  await ui.press({ key: 'check' })
  expect(runs.at(-1)?.slice(1, 3)).toEqual([`${CWD}/oncue-engine/dist/cli.js`, 'check'])

  // The picked copy lost its packages: the pick is dropped and the plugin's own engine runs again.
  files.delete(`${CWD}/oncue-engine/node_modules`)
  await ui.press({ key: 'check' })
  expect(runs.at(-1)?.[1]).toMatch(/\/engine\/dist\/cli\.js$/)
  expect(runs.at(-1)?.[1]).not.toBe(`${CWD}/oncue-engine/dist/cli.js`)
  await ui.unmount()
})

test('an engine missing a package says it is not installed, even when the stack trace is long', async ($, on) => {
  const trace = ["Error: Cannot find module 'sharp'", ...Array.from({ length: 20 }, (_, i) => `    at frame${i} (x.js:1:1)`)].join('\n')
  host(on as unknown as Hook, fresh(), [], { stdout: () => trace, exitCode: 1 })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /engine is not installed/ })).toBeDefined()
  await ui.unmount()
})

test('a check that passes is shown as it is, even when a narration line names a missing module', async ($, on) => {
  const out = ["1 hook   Cannot find module 'sharp' is the error you will meet.", ...Array.from({ length: 20 }, (_, i) => `${i + 2} card   Beat ${i + 2}.`), '21 beats. OK.'].join('\n')
  host(on as unknown as Hook, fresh(), [], { stdout: () => out })

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /21 beats\. OK\./ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /engine is not installed/ })).toBeUndefined()
  await ui.unmount()
})

// loadSpec needs each of these, so clearing one would write a short.json every engine command refuses.
for (const key of ['brand.name', 'brand.logo', 'brand.fonts.sans', 'brand.fonts.mono', 'brand.deckFonts.head', 'brand.deckFonts.body']) {
  test(`clearing ${key} is refused and the file left as it was`, async ($, on) => {
    const full = { ...SPEC, brand: { ...SPEC.brand, logo: 'logo.png', fonts: { sans: 'inter', mono: 'jetbrains-mono' }, deckFonts: { head: 'Arial', body: 'Arial', mono: 'Courier New' } } }
    const before = `${JSON.stringify(full, null, 2)}\n`
    const files: Files = new Map([[PATH, before]])
    host(on as unknown as Hook, files, [])

    await $.command.run(OPEN)
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    await ui.input({ key, text: '  ' })
    expect(files.get(PATH)).toBe(before)
    expect((await ui.find({ type: 'Text', text: /is required/ }))).toBeDefined()

    // The optional deck mono may still be cleared.
    await ui.input({ key: 'brand.deckFonts.mono', text: '' })
    expect(JSON.parse(files.get(PATH)!).brand.deckFonts).toEqual({ head: 'Arial', body: 'Arial' })
    await ui.unmount()
  })
}

test('a wash is refused while no hook opens on a story cover, and written once one does', async ($, on) => {
  const files = fresh()
  const before = files.get(PATH)
  host(on as unknown as Hook, files, [])

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'theme.wash', value: 'faint' })
  expect(files.get(PATH)).toBe(before)
  expect((await ui.find({ type: 'Text', text: /storyCover/ }))).toBeDefined()
  await ui.unmount()

  const covered = { ...SPEC, lines: [{ vo: 'Hello there.', scene: { kind: 'hook', headline: 'Hi', storyCover: 'cover/cover.json' } }] }
  files.set(PATH, `${JSON.stringify(covered, null, 2)}\n`)
  await $.command.run(OPEN)
  const again = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await again.select({ key: 'theme.wash', value: 'faint' })
  expect(JSON.parse(files.get(PATH)!).theme.wash).toBe('faint')
  await again.unmount()
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: a voice pick is saved in short.json and checked, and records nothing`, { options: { enginePath: '/eng' } }, async ($, on) => {
    const files = fresh()
    const runs: string[][] = []
    host(on as unknown as Hook, files, runs)

    await $.command.run(OPEN)
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /already has a recording/ })).toBeUndefined()
    const opened = runs.length
    await ui.select({ key: 'voice.use', value: 'elevenlabs' })
    const saved = JSON.parse(files.get(PATH)!)
    expect(saved.voice).toEqual({ use: 'elevenlabs' })
    expect(saved.lines).toEqual(SPEC.lines)
    expect(runs.slice(opened)).toEqual([['node', '/eng/dist/cli.js', 'check', PATH]])

    await ui.select({ key: 'voice.use', value: '(default)' })
    expect('use' in JSON.parse(files.get(PATH)!).voice).toBe(false)
    await ui.unmount()
  })
}

test('changing the voice keeps the hidden spellings', async ($, on) => {
  const files: Files = new Map([[PATH, `${JSON.stringify({ ...SPEC, voice: { use: 'kokoro', say: { Nguyen: 'win' } } }, null, 2)}\n`]])
  host(on as unknown as Hook, files, [])

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'voice.use', value: 'recording' })
  expect(JSON.parse(files.get(PATH)!).voice).toEqual({ use: 'recording', say: { Nguyen: 'win' } })
  await ui.unmount()
})

test('a video that is already recorded says a new voice means recording again', async ($, on) => {
  const files = fresh()
  host(on as unknown as Hook, files, [])
  on('fs.list', (() => ({ value: [{ name: 'voiceover-01.mp3', kind: 'file', size: 1, mtimeMs: 0, isLink: false }] })) as never)

  await $.command.run(OPEN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /already has a recording.*recording and rendering it again/ })).toBeDefined()
  await ui.unmount()
})
