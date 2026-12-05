/** The short.json the pane edits: its resolved path and its text as last read or written. */
export type Doc = { path: string; text: string }

/** What the last engine run said, shown at the foot of the pane. */
export type Report = { label: string; ok: boolean; text: string }

declare module 'claude-code' {
  interface PluginState {
    oncue: {
      doc: Shaped<Doc | null>
      report: Shaped<Report | null>
    }
  }
}
