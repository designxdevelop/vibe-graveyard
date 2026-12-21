import sharp from 'sharp'
import { copyFileSync, readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = join(__dirname, '..', 'public')
const ogSourceDir = join(__dirname, 'assets', 'og')

// Colors
const BLACK = '#0a0a0a'
const GREEN = '#00ff00'
const GREEN_DIM = '#004400'
const GRAY = '#666666'
const GRAY_DARK = '#333333'
const GRASS = '#1a4d1a'
const DIRT = '#3d2817'

// Create a 32x32 favicon
async function generateFavicon() {
  const size = 32
  
  // Create pixel data for a gravestone
  const pixels = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let color = BLACK
      
      // Gravestone body
      if (x >= 8 && x < 24 && y >= 10 && y < 28) color = GRAY
      if (x >= 10 && x < 22 && y >= 8 && y < 12) color = GRAY
      if (x >= 12 && x < 20 && y >= 6 && y < 10) color = GRAY
      
      // Shadow
      if (x >= 8 && x < 24 && y >= 26 && y < 28) color = GRAY_DARK
      if (x >= 22 && x < 24 && y >= 10 && y < 28) color = GRAY_DARK
      
      // Cross on top
      if (x >= 14 && x < 18 && y >= 2 && y < 4) color = GREEN
      if (x >= 15 && x < 17 && y >= 1 && y < 5) color = GREEN
      
      // RIP text area (simplified)
      if (y >= 13 && y < 17) {
        // R
        if ((x === 11 || x === 12) && y >= 13 && y < 17) color = GREEN
        if (x === 13 && (y === 13 || y === 15)) color = GREEN
        // I
        if (x === 15 && y >= 13 && y < 17) color = GREEN
        // P
        if ((x === 17 || x === 18) && y >= 13 && y < 17) color = GREEN
        if (x === 19 && (y === 13 || y === 14)) color = GREEN
      }
      
      // Ground
      if (y >= 28) color = GRASS
      if (x >= 6 && x < 8 && y === 27) color = GRASS
      if (x >= 12 && x < 14 && y === 27) color = GRASS
      if (x >= 20 && x < 22 && y === 27) color = GRASS
      
      const r = parseInt(color.slice(1, 3), 16)
      const g = parseInt(color.slice(3, 5), 16)
      const b = parseInt(color.slice(5, 7), 16)
      pixels.push(r, g, b, 255)
    }
  }
  
  const favicon = join(publicDir, 'favicon.png')
  const buffer = Buffer.from(pixels)
  
  await sharp(buffer, {
    raw: {
      width: size,
      height: size,
      channels: 4
    }
  })
    .png()
    .toFile(favicon)
  copyFileSync(favicon, join(publicDir, 'favicon.ico'))

  // Keep the gravestone's pixel edges sharp at both Apple home screen paths.
  const touchIcon = join(publicDir, 'apple-touch-icon.png')
  await sharp(favicon)
    .removeAlpha()
    .resize(180, 180, { kernel: 'nearest' })
    .png()
    .toFile(touchIcon)
  copyFileSync(touchIcon, join(publicDir, 'apple-touch-icon-precomposed.png'))

  console.log('Generated favicons and Apple touch icons')
}

// Keep the default social card in sync with the site's pixel art.
async function generateCover() {
  const title = await sharp(join(publicDir, 'title.svg'), { density: 216 }).png().toBuffer()
  await sharp(join(publicDir, 'cemetery.png'))
    .resize(2208, 735, { kernel: 'nearest' })
    .extract({ left: 678, top: 60, width: 1200, height: 630 })
    .composite([
      { input: join(ogSourceDir, 'og-image.svg') },
      { input: title, top: 124, left: 68 },
    ])
    .png()
    .toFile(join(publicDir, 'og-image.png'))
}

// The download keeps the full inscription. Link previews leave more room for the reaper.
async function generateCertificateFrame() {
  const scene = sharp(join(publicDir, 'cemetery.png'))
    .resize(2208, 735, { kernel: 'nearest' })
    .extract({ left: 618, top: 66, width: 1200, height: 630 })
  const shade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <linearGradient id="shade">
      <stop stop-color="#060806"/>
      <stop offset=".36" stop-color="#060806" stop-opacity=".94"/>
      <stop offset=".66" stop-color="#060806" stop-opacity="0"/>
    </linearGradient>
    <rect width="1200" height="630" fill="url(#shade)"/>
  </svg>`)
  await scene.clone().composite([{ input: shade }]).png()
    .toFile(join(__dirname, '..', 'src', 'assets', 'social-frame.png'))

  const stone = await sharp(join(publicDir, 'stone-arch.png'))
    .resize(704, 610, { fit: 'fill', kernel: 'nearest' }).png().toBuffer()
  const title = await sharp(join(publicDir, 'title.svg'), { density: 108 }).png().toBuffer()
  const details = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <pattern id="scan" width="3" height="3" patternUnits="userSpaceOnUse">
      <rect width="3" height="1" fill="#000" opacity=".07"/>
    </pattern>
    <rect width="1200" height="630" fill="url(#scan)"/>
    <path fill="#46533e" d="M264 89h58v3h-58zM406 89h58v3h-58z"/>
    <path transform="translate(340 66) scale(3)" fill="#8bff57" fill-rule="evenodd"
      d="M5 1h6v1h2v1h1v2h1v5h-1v1h-2v3h-1v1h-1v-3H9v3H7v-3H6v3H5v-1H4v-3H2v-1H1V5h1V3h1V2h2ZM3 6v3h3V6Zm7 0v3h3V6ZM7 9v2h2V9Z"/>
  </svg>`)
  await scene
    .composite([
      { input: stone, left: 12, top: 10 },
      { input: details },
      { input: title, left: 804, top: 500 },
    ])
    .png()
    .toFile(join(__dirname, '..', 'src', 'assets', 'certificate-frame.png'))
}

async function generateOGImages() {
  await generateCover()
  await generateCertificateFrame()
  const imageNames = [
    'og-image-night',
    'og-image-terminal',
    'og-image-arcade',
  ]

  for (const imageName of imageNames) {
    const svgPath = join(ogSourceDir, `${imageName}.svg`)
    const pngPath = join(publicDir, `${imageName}.png`)
    const svg = readFileSync(svgPath)

    await sharp(svg).png().toFile(pngPath)
    console.log(`Generated ${imageName}.png`)
  }
}

// Run generation
async function main() {
  try {
    await generateFavicon()
    await generateOGImages()
    console.log('All images generated successfully!')
  } catch (err) {
    console.error('Error generating images:', err)
    process.exit(1)
  }
}

main()
