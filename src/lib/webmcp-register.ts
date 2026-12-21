import type { submitGrave } from '../server/graves'
import type { burialTool } from './webmcp.ts'

type ModelContext = {
  registerTool(tool: ReturnType<typeof burialTool>, options: { signal: AbortSignal }): Promise<void>
  waitForToolsUntil?(ready: Promise<void>): void
}

export function publicPage(path: string) {
  return /^\/(?:submit\/?|grave\/[^/]+\/?)?$/.test(path)
}

export function registerWebMcp(page: Window, submit: typeof submitGrave) {
  if (page.top !== page || !publicPage(page.location.pathname)) return
  const context = (page.document as Document & { modelContext?: ModelContext }).modelContext
  if (!context?.registerTool) return

  const controller = new AbortController()
  const ready = import('./webmcp.ts').then(({ burialTool }) => {
    const { signal } = controller
    if (signal.aborted) return
    const confirm = (text: string) => publicPage(page.location.pathname) && page.confirm(text)
    return context.registerTool(burialTool(submit, confirm, signal), { signal })
  }).catch(() => {
    if (!controller.signal.aborted) console.warn('WebMCP burial tool unavailable.')
  })
  context.waitForToolsUntil?.(ready)
  return () => controller.abort()
}
