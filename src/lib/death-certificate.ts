import type { Grave } from '@/server/schema'

type Memorial = Pick<Grave, 'name' | 'causeOfDeath' | 'epitaph' | 'birthDate' | 'deathDate'>

const paper = '#050705'
const bone = '#f3f3e9'
const lime = '#8bff57'
const mono = '"JetBrains Mono Variable", ui-monospace, monospace'

// Each : shades the bone with a checkerboard of 3px dots.
const skull = [
  '           ##########           ',
  '        ###############:        ',
  '      ############# ###:::      ',
  '     ############# #####:::     ',
  '    #############  ######:::    ',
  '   ###############  ######:::   ',
  '  #################  ######:::  ',
  '  ###############   ########::  ',
  ' ################  #########::: ',
  ' ############### #####  ####::: ',
  ' ######################::###::: ',
  ' ######::############:::::##::: ',
  ' :###:    ::######::      :##:: ',
  ' :##        :####:          ##: ',
  '  ##          ##           :#:  ',
  '  #::         ##          :##:  ',
  '  :##        :##:         ##::  ',
  '   ##:       ####        :##:   ',
  '   :##::   :##  ##:     :###:   ',
  '  :##########    ###########::  ',
  '  ######:####    ###:######:::  ',
  '   ::::  ###  ::  ###:   ::::   ',
  '         ### :##: ###:          ',
  '        :###########:::         ',
  '        ###:##:##:##:##         ',
  '        :## ## ## ## #:         ',
  '     :#      # ## #      #:     ',
  '     :##                ::#     ',
  '      :##  # ## ## #   :::      ',
  '       :#### ## ## ####::       ',
  '        :#############::        ',
  '          :########:::          ',
  '            ::::::::            ',
]

function drawSeal(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = lime
  skull.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const left = 68 + x * 9
      const top = 194 + y * 9
      if (row[x] === '#') ctx.fillRect(left, top, 9, 9)
      if (row[x] === ':') {
        for (let i = (x + y) % 2; i < 9; i += 2) {
          ctx.fillRect(left + (i % 3) * 3, top + Math.floor(i / 3) * 3, 3, 3)
        }
      }
    }
  })
}

function drawCertificate(ctx: CanvasRenderingContext2D, grave: Memorial) {
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 1200, 630)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = lime
  ctx.font = '20px PressStart2P, ' + mono
  ctx.fillText('DEATH CERTIFICATE', 54, 59)
  ctx.font = 'bold 24px ' + mono
  ctx.textAlign = 'right'
  ctx.fillText('vibegraveyard.rip', 1146, 59)
  ctx.textAlign = 'left'

  for (const y of [101, 586]) {
    ctx.fillStyle = '#506943'
    ctx.fillRect(52, y, 1096, 1)
    ctx.fillStyle = lime
    for (const x of [52, 1148]) {
      ctx.fillRect(x - 9, y - 1, 20, 3)
      ctx.fillRect(x - 1, y - 9, 3, 20)
    }
  }
  drawSeal(ctx)

  const left = 398
  const width = 1146 - left
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null
  // Fit all three inscriptions independently so even a long name leaves
  // room for the entire epitaph. Only break inside a word if it can't fit.
  function inscription(value: string, size: number, height: number, bold = false) {
    const words = value.trim().split(/\s+/)
    for (; ; size = Math.max(12, Math.floor(size * 0.92))) {
      ctx.font = `${bold ? 'bold ' : ''}${size}px ${mono}`
      const lines: string[] = []
      let line = ''
      for (const word of words) {
        const next = line ? `${line} ${word}` : word
        if (ctx.measureText(next).width <= width) {
          line = next
          continue
        }
        if (line) lines.push(line)
        if (ctx.measureText(word).width <= width) {
          line = word
          continue
        }
        line = ''
        const pieces = segmenter ? Array.from(segmenter.segment(word), part => part.segment) : word
        for (const segment of pieces) {
          if (line && ctx.measureText(line + segment).width > width) {
            lines.push(line)
            line = ''
          }
          line += segment
        }
      }
      if (line) lines.push(line)
      const step = Math.round(size * 1.22)
      if (lines.length * step <= height || size <= 12) {
        return { font: ctx.font, lines, step, height: step * lines.length }
      }
    }
  }

  const title = inscription(grave.name, 76, 106, true)
  const epitaph = inscription(`“${grave.epitaph.trim()}”`, 35, 150)
  const cause = inscription(grave.causeOfDeath, 28, 88)
  let y = Math.round(344 - (title.height + epitaph.height + cause.height + 120) / 2)
  function write(block: typeof title) {
    ctx.fillStyle = bone
    ctx.font = block.font
    for (const line of block.lines) {
      ctx.fillText(line, left, y + block.step / 2, width)
      y += block.step
    }
  }

  ctx.fillStyle = lime
  ctx.font = '15px PressStart2P, ' + mono
  ctx.fillText('HERE LIES', left, y + 8)
  const { birthDate, deathDate } = grave
  if (birthDate || deathDate) {
    const dates = birthDate && deathDate
      ? `${birthDate} — ${deathDate}`
      : birthDate ? `BORN ${birthDate}` : `DIED ${deathDate}`
    ctx.fillStyle = '#b3c0ad'
    ctx.font = '20px ' + mono
    ctx.textAlign = 'right'
    ctx.fillText(dates, 1146, y + 8, width - 175)
    ctx.textAlign = 'left'
  }
  y += 34
  write(title)
  y += 12
  write(epitaph)
  y += 40
  ctx.fillStyle = lime
  ctx.font = '15px PressStart2P, ' + mono
  ctx.fillText('CAUSE OF DEATH', left, y + 8)
  y += 34
  write(cause)
}

export async function downloadDeathCertificate(grave: Memorial): Promise<void> {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not draw the death certificate.')

  // Load the local faces before measuring. System monospace is a safe fallback.
  await document.fonts?.load(`15px PressStart2P, ${mono}`).catch(() => undefined)
  drawCertificate(ctx, grave)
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
