import { z } from 'zod'
import { GRAVE_LIMITS, isGraveDate, isProjectUrl } from '../lib/grave-input.ts'

function requiredText(label: string, limit: number) {
  return z.string().trim()
    .min(1, `${label} is required.`)
    .max(limit, `${label} must be ${limit} characters or fewer.`)
}

const date = z.string().trim().refine(
  value => !value || isGraveDate(value),
  'Enter a valid date in YYYY-MM-DD format.'
)

const details = z.object({
  name: requiredText('Project name', GRAVE_LIMITS.name),
  causeOfDeath: requiredText('Cause of death', GRAVE_LIMITS.causeOfDeath),
  epitaph: requiredText('Epitaph', GRAVE_LIMITS.epitaph),
  url: z.string().trim().refine(value => !value || isProjectUrl(value), 'Use an HTTP or HTTPS project URL.'),
  birthDate: date,
  deathDate: date,
  techStack: z.array(requiredText('Technology', GRAVE_LIMITS.techItem))
    .max(GRAVE_LIMITS.techItems, `Choose up to ${GRAVE_LIMITS.techItems} technologies.`),
  starCount: z.int().nonnegative().nullable(),
})

function validOrder({ birthDate, deathDate }: z.output<typeof details>) {
  return !birthDate || !deathDate || deathDate >= birthDate
}

const dateOrderError = { path: ['deathDate'], message: 'Death date cannot come before birth date.' }

// The existing D1 columns for URL and dates are NOT NULL. Blank means unknown.
const submission = details.extend({
  url: details.shape.url.default(''),
  birthDate: date.default(''),
  deathDate: date.default(''),
  techStack: details.shape.techStack.default([]),
  starCount: details.shape.starCount.default(null),
  submittedBy: z.string().trim().max(GRAVE_LIMITS.submittedBy).optional(),
}).refine(validOrder, dateOrderError)

// The editor sends all editable fields, including empty values to clear details.
const edit = z.object({
  id: z.string().min(1),
  password: z.string().min(1),
  approve: z.boolean().default(false),
  updates: details.refine(validOrder, dateOrderError),
})

function validator<T extends z.ZodType>(schema: T) {
  return (input: z.input<T>): z.output<T> => {
    const result = schema.safeParse(input)
    if (!result.success) throw new Error(result.error.issues[0].message)
    return result.data
  }
}

export const validateSubmission = validator(submission)
export const validateEdit = validator(edit)
