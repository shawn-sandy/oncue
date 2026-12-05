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
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  }) as never)
  on('ui.open', (() => ({ value: { isPlaced: true } })) as never)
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
