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

/** Stands in for the engine: an in-memory disk, and a process runner that records each argv. */
function host(on: Hook, files: Files, runs: string[][]): void {
  on('fs.exists', ((_: unknown, e: { path: string }) => ({ value: files.has(e.path) })) as never)
  on('fs.stat', ((_: unknown, e: { path: string }) => ({ value: { kind: 'file', size: 1, mtimeMs: 0, isLink: false, realPath: e.path } })) as never)
  on('fs.read', ((_: unknown, e: { path: string }) => ({ value: files.get(e.path) ?? '' })) as never)
  on('fs.write', ((_: unknown, e: { path: string; text: string }) => {
    files.set(e.path, e.text)
    return { value: undefined }
  }) as never)
  on('process.run', ((_: unknown, e: { argv: string[] }) => {
    runs.push([...e.argv])
    return { value: { exitCode: 0, stdout: '9 beats. OK.', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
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
