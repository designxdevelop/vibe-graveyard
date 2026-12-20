const glyphs = {
  cross: 'M7 0h2v1h1v3h4v1h1v2h-1v1h-4v7H9v1H7v-1H6V8H2V7H1V5h1V4h4V1h1Z',
  skull: 'M5 1h6v1h2v1h1v2h1v5h-1v1h-2v3h-1v1h-1v-3H9v3H7v-3H6v3H5v-1H4v-3H2v-1H1V5h1V3h1V2h2ZM3 6v3h3V6Zm7 0v3h3V6ZM7 9v2h2V9Z',
  ghost: 'M5 1h6v1h2v2h1v2h1v9h-2v-2h-2v2H9v-2H7v2H5v-2H3v2H1V6h1V4h1V2h2ZM4 6v3h2V6Zm6 0v3h2V6Z',
  hourglass: 'M2 1h12v2h-1v3h-1v1h-1v1h-1v1h1v1h1v1h1v2h1v2H2v-2h1v-2h1v-1h1V9h1V8H5V7H4V6H3V3H2Zm3 2v2h6V3Zm0 10h1v-1h1v-1h2v1h1v1h1v-2h-1v-1H9V9H7v1H6v1H5Z',
  bat: 'M0 3h2v1h2v1h1v2h1V4h1v1h2V4h1v3h1V5h1V4h2V3h2v6h-1V8h-2v1h-2v2H9v2H7v-2H5V9H3V8H1v1H0Z',
  candle: 'M7 0h2v2h1v2h1v1h-1v1H9v1H7V6H6V5H5V3h1V2h1ZM5 8h6v6h2v1H3v-1h2Zm3 1v3h1V9Z',
  spade: 'M11 0h2v1h1v1h1v1h1v2h-1v1h-1v1h-3V6h-1v1H9v1H8v1H7v1h1v1h1v1H8v1H7v1H6v1H4v1H0v-4h1v-2h1V9h1V8h1V7h1v1h1V7h1V6h1V5h1V2h1V1h1Zm0 2v2h1v1h2V4h-1V3h-1V2Z',
  dice: 'M2 1h12v1h1v12h-1v1H2v-1H1V2h1ZM4 4v2h2V4Zm6 0v2h2V4ZM7 7v2h2V7Zm-3 3v2h2v-2Zm6 0v2h2v-2Z',
  grave: 'M5 1h6v1h2v2h1v9h2v2H0v-2h2V4h1V2h2Zm2 3v2H5v2h2v3h2V8h2V6H9V4Z',
  arrow: 'M9 2h2v2h2v2h2v4h-2v2h-2v2H9v-2h1v-2h2V9H1V7h11V6h-2V4H9Z',
  coin: 'M5 0h6v1h2v2h1v2h1v6h-1v2h-1v2h-2v1H5v-1H3v-2H2v-2H1V5h1V3h1V1h2ZM5 2v1H4v2H3v6h1v2h1v1h6v-1h1v-2h1V5h-1V3h-1V2Zm2 2h2v8H7Z',
}
export type Glyph = keyof typeof glyphs

export function PixelIcon({ name, size = 18 }: { name: Glyph; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d={glyphs[name]} fillRule="evenodd" />
    </svg>
  )
}
