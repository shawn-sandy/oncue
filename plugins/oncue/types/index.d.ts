/** The short.json the pane edits: its resolved path and its text as last read or written. */
export type Doc = { path: string; text: string }

/** What the last engine run or edit said, and the file it was about. */
/** `fix`: a workspace engine with its packages installed, offered when the run failed for a missing package. */
export type Report = { path: string; label: string; ok: boolean; text: string; fix?: string }

declare module 'claude-code' {
  interface PluginState {
    oncue: {
      doc: Shaped<Doc | null>
      report: Shaped<Report | null>
      /** Whether the pane shows the last run's whole output, not just its last line. */
      details: Shaped<boolean>
      /** A workspace engine the person chose in the pane; '' until then. */
      picked: Shaped<string>
    }
  }
}
