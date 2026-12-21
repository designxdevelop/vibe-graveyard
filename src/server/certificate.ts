import { Buffer } from 'node:buffer'
import { initSync, Renderer, type Node } from '@takumi-rs/wasm'
import wasm from '@takumi-rs/wasm/auto'
import mono from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?inline'
import pixel from '@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2?inline'
import background from '../assets/social-frame.png?inline'
import { fitInscription } from '@/lib/death-certificate'
import { socialDates, socialImageSize, type Inscription } from '@/lib/memorial'

initSync({ module: wasm })
const renderer = new Renderer()

function decode(url: string) {
  return Buffer.from(url.split(',')[1], 'base64')
}
const fonts = [mono, pixel].map(decode)
const frame = decode(background)
const { width, height } = socialImageSize

// JetBrains Mono has a fixed advance of 600 units per 1000 em in every weight.
function measure(value: string, size: number) {
  return Array.from(value).length * size * 0.6
}

export function renderCertificate(grave: Inscription) {
  const children: Node[] = [{ type: 'image', src: frame, width, height }]
  const fit = fitInscription(650, measure)
  const title = fit(grave.name, 80, 140, true)
  const cause = fit(grave.causeOfDeath, 42, 108)
  const dates = socialDates(grave)
  const green = '#8bff57'
  let top = Math.round((height - title.height - cause.height - 216) / 2)
  function line(text: string, fontSize: number, color: string, bold = false, pixel = false) {
    children.push({
      type: 'text', text,
      style: {
        position: 'absolute', left: 70, top, lineHeight: 1, whiteSpace: 'nowrap',
        fontFamily: pixel ? '"Press Start 2P"' : 'JetBrains Mono',
        fontSize, fontWeight: bold ? 700 : 400, color,
      },
    })
  }
  function block(value: typeof title) {
    for (const text of value.lines) {
      line(text, value.style.size, value.style.color, value.style.bold)
      top += value.step
    }
  }
  line('DEATH CERTIFICATE', 22, green, false, true)
  top += 60
  block(title)
  top += 12
  line(dates, 24, '#bdcbb5')
  top += 98
  line('CAUSE OF DEATH', 18, green, false, true)
  top += 46
  block(cause)
  return renderer.render({ type: 'container', children }, { width, height, fonts })
}
