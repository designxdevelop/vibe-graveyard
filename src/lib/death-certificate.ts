import { certificateDate, socialImageSize, type Inscription } from './memorial.ts'

type Lettering = { size: number, color: string, bold?: boolean, pixel?: boolean }
type DrawText = (text: string, x: number, y: number, style: Lettering, maxWidth?: number) => void
type Measure = (text: string, size: number, bold: boolean) => number

const bone = '#f3f3e9'
const lime = '#8bff57'
const mono = '"JetBrains Mono Variable", ui-monospace, monospace'

export function fitInscription(width: number, measure: Measure) {
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null
  // Fit all three inscriptions independently so even a long name leaves
  // room for the entire epitaph. Only break inside a word if it can't fit.
  return function inscription(value: string, size: number, height: number, bold = false) {
    const words = value.trim().split(/\s+/)
    for (; ; size = Math.max(12, Math.floor(size * 0.92))) {
      const fits = (line: string) => measure(line, size, bold) <= width
      const lines: string[] = []
      let line = ''
      for (const word of words) {
        const next = line ? `${line} ${word}` : word
        if (fits(next)) {
          line = next
          continue
        }
        if (line) lines.push(line)
        if (fits(word)) {
          line = word
          continue
        }
        line = ''
        const pieces = segmenter ? Array.from(segmenter.segment(word), part => part.segment) : word
        for (const segment of pieces) {
          if (line && !fits(line + segment)) {
            lines.push(line)
            line = ''
          }
          line += segment
        }
      }
      if (line) lines.push(line)
      const step = Math.round(size * 1.22)
      if (lines.length * step <= height || size <= 12) {
        return { style: { size, bold, color: bone }, lines, step, height: step * lines.length }
      }
    }
  }
}

function drawCertificateText(grave: Inscription, measure: Measure, text: DrawText) {
  const center = 364
  const width = 528
  const label = { size: 18, color: lime, bold: true }
  text('DEATH CERTIFICATE', center, 143, { size: 24, color: lime, pixel: true })
  text('vibegraveyard.rip', 937, 602, { size: 18, color: '#b3c0ad' })

  const inscription = fitInscription(width, measure)
  const title = inscription(grave.name, 60, 74, true)
  const epitaph = inscription(`“${grave.epitaph.trim()}”`, 27, 115)
  const cause = inscription(grave.causeOfDeath, 26, 66, true)
  const gap = Math.floor((352 - title.height - epitaph.height - cause.height - 80) / 3)
  let y = 168
  function write(block: typeof title) {
    for (const line of block.lines) {
      text(line, center, y + block.step / 2, block.style, width)
      y += block.step
    }
  }

  write(title)
  y += gap
  const dateStyle = { size: 22, color: '#d7decc' }
  text('DATE OF BIRTH', center - 125, y + 9, label)
  text('DATE OF DEATH', center + 125, y + 9, label)
  text(certificateDate(grave.birthDate), center - 125, y + 36, dateStyle)
  text(certificateDate(grave.deathDate), center + 125, y + 36, dateStyle)
  y += 52 + gap
  write(epitaph)
  y += gap
  text('CAUSE OF DEATH', center, y + 9, label)
  y += 28
  write(cause)
}

export async function downloadDeathCertificate(grave: Inscription): Promise<void> {
  const canvas = document.createElement('canvas')
  canvas.width = socialImageSize.width
  canvas.height = socialImageSize.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not draw the death certificate.')

  const frame = new Image()
  frame.src = new URL('../assets/certificate-frame.png', import.meta.url).href
  await Promise.all([
    frame.decode(),
    document.fonts?.load(`24px PressStart2P, ${mono}`).catch(() => undefined),
    document.fonts?.load(`bold 60px ${mono}`).catch(() => undefined),
  ])
  ctx.drawImage(frame, 0, 0)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const font = (size: number, bold = false, pixel = false) =>
    `${bold ? 'bold ' : ''}${size}px ${pixel ? 'PressStart2P, ' : ''}${mono}`
  drawCertificateText(grave, (value, size, bold) => {
    ctx.font = font(size, bold)
    return ctx.measureText(value).width
  }, (value, x, y, style, maxWidth) => {
    ctx.fillStyle = style.color
    ctx.font = font(style.size, style.bold, style.pixel)
    ctx.fillText(value, x, y, maxWidth)
  })
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!png) throw new Error('Could not export the death certificate.')

  // Leave room for the suffix even when each code point requires four bytes.
  const slug = Array.from(grave.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-'))
    .slice(0, 48).join('').replace(/^-|-$/g, '')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(png)
  link.download = `${slug || 'project'}-death-certificate.png`
  // Allow browsers that start the download asynchronously to consume the blob.
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
  link.click()
}
