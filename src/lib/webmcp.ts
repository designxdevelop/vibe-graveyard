import { submission } from '../server/grave-validation.ts'
import type { submitGrave } from '../server/graves'
import { memorialUrl } from './memorial.ts'

const input = submission.strict()

function preview(data: ReturnType<typeof input.parse>) {
  // Quote agent-supplied values so embedded newlines can't add fake form fields.
  return [
    'Submit this memorial to Vibe Graveyard? All details may become public immediately.',
    'Project: ' + JSON.stringify(data.name),
    'Cause of death: ' + JSON.stringify(data.causeOfDeath),
    'Epitaph: ' + JSON.stringify(data.epitaph),
    data.birthDate && 'Born: ' + data.birthDate,
    data.deathDate && 'Died: ' + data.deathDate,
    data.url && 'URL: ' + JSON.stringify(data.url),
    data.techStack.length > 0 && 'Stack: ' + JSON.stringify(data.techStack),
    data.starCount !== null && 'Stars: ' + data.starCount,
    data.submittedBy && 'Submitted by: ' + JSON.stringify(data.submittedBy),
  ].filter(Boolean).join('\n')
}

export function burialTool(submit: typeof submitGrave, confirm: (text: string) => boolean, active: AbortSignal) {
  let submitting = false
  return {
    name: 'bury_project',
    description: 'Submit one project to Vibe Graveyard for possible immediate publication. Ask the user for permission and omit unknown details. Dates are YYYY-MM-DD. Use HTTP or HTTPS for the project URL.',
    inputSchema: input.toJSONSchema({ io: 'input' }),
    annotations: { readOnlyHint: false, consequentialHint: true },
    async execute(args: unknown, { signal }: { signal?: AbortSignal } = {}) {
      if (submitting) return { status: 'busy', message: 'A burial is already in progress.' }
      if (active.aborted || signal?.aborted) return { status: 'cancelled' }

      const result = input.safeParse(args)
      if (!result.success) {
        const issue = result.error.issues[0]
        return { status: 'invalid', message: issue.code === 'unrecognized_keys'
          ? 'Only send fields in the burial schema.'
          : [issue.path.join('.'), issue.message].filter(Boolean).join(': ') }
      }

      const text = preview(result.data)
      // Long dialogs can be truncated. Require manual review on the full form instead.
      if (text.length > 1000 || /[\u2028-\u202e\u2066-\u2069]/.test(text)) {
        return { status: 'manual-review', message: 'Review these details in the full form at /submit. Nothing was sent.' }
      }
      if (!confirm(text) || active.aborted || signal?.aborted) return { status: 'cancelled' }

      submitting = true
      try {
        const response = await submit({ data: result.data, signal })
        if (response.status === 'rate-limited') {
          return { status: response.status, message: 'Too many burials. Wait a minute before trying again.' }
        }
        if (response.status === 'pending') {
          return { status: response.status, message: 'Queued for moderation. No public memorial yet. Please do not resubmit.' }
        }
        const url = memorialUrl(response.id)
        return { status: response.status, memorialUrl: url, certificateUrl: url + '/certificate.png' }
      } catch {
        return { status: 'unknown', message: 'Could not confirm the burial. Check the graveyard before trying again.' }
      } finally {
        submitting = false
      }
    },
  }
}
