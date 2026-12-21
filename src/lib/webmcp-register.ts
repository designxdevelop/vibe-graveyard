import type { submitGrave } from '../server/graves'
import type { burialTool } from './webmcp.ts'

type ModelContext = {
  registerTool(tool: ReturnType<typeof burialTool>, options: { signal: AbortSignal }): Promise<void>
  waitForToolsUntil?(ready: Promise<void>): void
}

export function publicPage(path: string) {
  return /^\/(?:submit\/?|grave\/[^/]+\/?)?$/.test(path)
}

export function registerWebMcp(page: Window, submit: typeof submitGrave, onReady?: (ready: boolean) => void) {
  const context = (page.document as Document & { modelContext?: ModelContext }).modelContext
  if (page.top !== page || !publicPage(page.location.pathname) || !context?.registerTool) {
    onReady?.(false)
    return
  }

  const controller = new AbortController()
  const ready = import('./webmcp.ts').then(async ({ burialTool }) => {
    const { signal } = controller
    if (signal.aborted) return
    const confirm = (text: string) => publicPage(page.location.pathname) && page.confirm(text)
    await context.registerTool(burialTool(submit, confirm, signal), { signal })
    if (!signal.aborted) onReady?.(true)
  }).catch(() => {
    if (!controller.signal.aborted) onReady?.(false)
  })
  try {
    context.waitForToolsUntil?.(ready)
  } catch {
    // Some browsers only accept readiness hints during initial page load.
  }
  return () => controller.abort()
}
