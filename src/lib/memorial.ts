import type { Grave } from '@/server/schema'

export type Inscription = Pick<Grave, 'name' | 'causeOfDeath' | 'epitaph' | 'birthDate' | 'deathDate'>

// Dates on stones are calendar dates, independent of the reader's time zone.
const formatter = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})

export function certificateDate(value: string) {
  return Number.isFinite(Date.parse(value)) ? formatter.format(new Date(value)) : 'Unknown'
}

export function socialDates({ birthDate, deathDate }: Pick<Grave, 'birthDate' | 'deathDate'>) {
  const birth = certificateDate(birthDate)
  const death = certificateDate(deathDate)
  const born = birth === 'Unknown' ? '' : `Born ${birth} · `
  return born + (death === 'Unknown' ? 'Date of death unknown' : `Died ${death}`)
}

export function lifespan({ birthDate, deathDate }: Pick<Grave, 'birthDate' | 'deathDate'>) {
  const born = Number.isFinite(Date.parse(birthDate)) && formatter.format(new Date(birthDate))
  const died = Number.isFinite(Date.parse(deathDate)) && formatter.format(new Date(deathDate))
  if (born && died) return born === died ? born + ' · Same day' : born + ' – ' + died
  if (born) return 'Born ' + born
  return died ? 'Died ' + died : ''
}

export function memorialUrl(id: string) {
  return 'https://vibegraveyard.rip/grave/' + encodeURIComponent(id)
}

export const socialImageSize = { width: 1200, height: 630 }

export function socialImageMeta(image: string, alt: string) {
  return [
    { property: 'og:image', content: image },
    { property: 'og:image:alt', content: alt },
    { property: 'og:image:type', content: 'image/png' },
    { property: 'og:image:width', content: String(socialImageSize.width) },
    { property: 'og:image:height', content: String(socialImageSize.height) },
    { name: 'twitter:image', content: image },
    { name: 'twitter:image:alt', content: alt },
  ]
}

export function certificateMeta({ id, name, birthDate, deathDate, causeOfDeath }: Inscription & { id: string }) {
  return socialImageMeta(
    memorialUrl(id) + '/certificate.png',
    `Death certificate for ${name}. Date of birth: ${certificateDate(birthDate)}. Date of death: ${certificateDate(deathDate)}. Cause of death: ${causeOfDeath}`,
  )
}

export function obituary({ name, epitaph }: Pick<Grave, 'name' | 'epitaph'>) {
  const body = Array.from('RIP ' + name + '\n\n' + epitaph)
  // Leave space for the action and the shortened link, including double-width text.
  let weight = 0
  const end = body.findIndex(char => {
    weight += (char.codePointAt(0) ?? 0) > 0x10ff ? 2 : 1
    return weight > 222
  })
  const text = end < 0 ? body.join('') : body.slice(0, end).join('').trimEnd() + '…'
  return text + '\n\nPress F to pay respects.'
}
